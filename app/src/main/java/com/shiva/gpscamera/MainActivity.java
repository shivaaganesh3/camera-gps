package com.shiva.gpscamera;
import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.location.*;
import android.hardware.Camera;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.text.*;
import java.util.*;

public class MainActivity extends Activity {
    private static final int CAMERA_PERMISSION=11, LOCATION=12;
    private static final long MAX_AGE=120000L;
    private static final int BG=Color.rgb(16,27,34), PANEL=Color.rgb(26,43,49), MINT=Color.rgb(159,226,183), LIGHT=Color.rgb(234,244,243);
    private final Handler handler=new Handler(Looper.getMainLooper());
    private LocationManager lm;
    private Location fix, captureFix;
    private long launchTime;
    private Camera camera;
    private SurfaceView cameraSurface;
    private SurfaceHolder holder;
    private TextView liveOverlay;
    private boolean surfaceReady=false;
    private int cameraIndex=0;
    private boolean listening=false, capturing=false, isSample=false;
    private TextView locationStatus,message;
    private ImageView preview;
    private EditText note;
    private Button locate,take,save,share,demo;
    private Bitmap stamped;
    private Uri saved;
    private final LocationListener listener=new LocationListener(){
        public void onLocationChanged(Location l){if(fix==null || l.getTime()>=fix.getTime()){fix=new Location(l);showLocation();}}
        public void onProviderEnabled(String p){}
        public void onProviderDisabled(String p){showLocation();}
        public void onStatusChanged(String p,int s,Bundle b){}
    };
    private int dp(float x){return (int)(x*getResources().getDisplayMetrics().density+.5f);}
    private TextView text(String v,int size,int color){TextView t=new TextView(this);t.setText(v);t.setTextSize(size);t.setTextColor(color);return t;}
    private Button button(String text,boolean primary){Button b=new Button(this);b.setAllCaps(false);b.setText(text);b.setTextSize(primary?18:15);b.setMinHeight(dp(51));b.setTextColor(primary?BG:LIGHT);b.setBackgroundTintList(android.content.res.ColorStateList.valueOf(primary?MINT:PANEL));return b;}
    private void add(LinearLayout l,View v,int height){LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,height<0?height:dp(height));p.setMargins(0,dp(5),0,dp(5));l.addView(v,p);}
    @Override public void onCreate(Bundle state){super.onCreate(state);
        getWindow().setStatusBarColor(BG);getWindow().setNavigationBarColor(BG);
        lm=(LocationManager)getSystemService(LOCATION_SERVICE);
        ScrollView sc=new ScrollView(this);sc.setFillViewport(true);sc.setBackgroundColor(BG);
        LinearLayout l=new LinearLayout(this);l.setPadding(dp(18),dp(24),dp(18),dp(24));l.setOrientation(LinearLayout.VERTICAL);sc.addView(l);
        if(Build.VERSION.SDK_INT>=35) sc.setOnApplyWindowInsetsListener((view,insets)->{android.graphics.Insets i=insets.getInsets(WindowInsets.Type.systemBars());view.setPadding(i.left,i.top,i.right,i.bottom);return insets;});
        TextView title=text("GPS Camera",27,LIGHT);title.setTypeface(null,Typeface.BOLD);add(l,title,-2);add(l,text("Ad-free • On-device only",15,MINT),-2);
        FrameLayout cameraFrame=new FrameLayout(this);cameraFrame.setBackgroundColor(PANEL);
        cameraSurface=new SurfaceView(this);cameraFrame.addView(cameraSurface,new FrameLayout.LayoutParams(-1,-1));
        holder=cameraSurface.getHolder();holder.addCallback(new SurfaceHolder.Callback(){
            public void surfaceCreated(SurfaceHolder h){surfaceReady=true;openCamera();}
            public void surfaceChanged(SurfaceHolder h,int format,int w,int hgt){if(camera!=null&&!capturing)try{camera.stopPreview();camera.setPreviewDisplay(h);camera.startPreview();}catch(Exception e){message.setText("Cannot restart preview.");}}
            public void surfaceDestroyed(SurfaceHolder h){surfaceReady=false;releaseCamera();}
        });
        preview=new ImageView(this);preview.setBackgroundColor(PANEL);preview.setScaleType(ImageView.ScaleType.FIT_CENTER);preview.setContentDescription("Photo preview");preview.setVisibility(View.GONE);cameraFrame.addView(preview,new FrameLayout.LayoutParams(-1,-1));
        liveOverlay=text("Getting GPS…",14,LIGHT);liveOverlay.setPadding(dp(12),dp(10),dp(12),dp(10));liveOverlay.setBackgroundColor(0xb5000000);FrameLayout.LayoutParams ol=new FrameLayout.LayoutParams(-1,-2,Gravity.BOTTOM);cameraFrame.addView(liveOverlay,ol);add(l,cameraFrame,Math.max(260,Math.min(480,(int)(getResources().getDisplayMetrics().heightPixels*0.46f/getResources().getDisplayMetrics().density))));
        take=button("Take photo",true);add(l,take,-2);take.setOnClickListener(v->takePhoto());
        locationStatus=text("Location not requested",16,LIGHT);locationStatus.setPadding(dp(12),dp(12),dp(12),dp(12));locationStatus.setBackgroundColor(PANEL);add(l,locationStatus,-2);
        locate=button("Get GPS location",false);add(l,locate,-2);locate.setOnClickListener(v->requestLocation());
        add(l,text("Place or note (optional)",14,LIGHT),-2);note=new EditText(this);note.setSingleLine(true);note.setTextColor(LIGHT);note.setHintTextColor(Color.LTGRAY);note.setHint("e.g. College campus");note.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(80)});add(l,note,-2);
        message=text("Get your GPS fix, then open the camera.",14,Color.rgb(230,214,169));add(l,message,-2);
        save=button("Save to gallery",true);add(l,save,-2);save.setVisibility(View.GONE);save.setOnClickListener(v->savePhoto(false));
        share=button("Share photo",false);add(l,share,-2);share.setVisibility(View.GONE);share.setOnClickListener(v->savePhoto(true));
        demo=button("Try sample",false);add(l,demo,-2);demo.setOnClickListener(v->sample());
        add(l,text("GPS fix time and accuracy are printed on the photo. If location is missing, it is labelled unavailable. The app has no internet permission.",14,Color.LTGRAY),-2);setContentView(sc);
        handler.post(new Runnable(){public void run(){if(liveOverlay!=null){Location f=fresh();liveOverlay.setText((f==null?"GPS unavailable":coords(f)+"  ±"+Math.round(f.getAccuracy())+" m")+"\n"+dt(System.currentTimeMillis()));}handler.postDelayed(this,1000);}});
        if(checkSelfPermission(Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED || !allowed()){
            requestPermissions(new String[]{Manifest.permission.CAMERA,Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},CAMERA_PERMISSION);
        }else{startLocation();openCamera();}
    }
    private boolean allowed(){return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED||checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED;}
    private Location fresh(){return fix!=null&&StampRules.isFresh(fix.getTime(),System.currentTimeMillis())?new Location(fix):null;}
    private String dt(long ms){return new SimpleDateFormat("dd MMM yyyy, HH:mm:ss z",Locale.ENGLISH).format(new Date(ms));}
    private String coords(Location l){return StampRules.coordinates(l.getLatitude(),l.getLongitude());}
    private void showLocation(){Location f=fresh();if(f==null){locationStatus.setText(listening?"Getting location…":"Location not ready. Tap Get GPS location.");}else{locationStatus.setText("Location ready\n"+coords(f)+"  ±"+Math.round(f.getAccuracy())+" m\nFix: "+dt(f.getTime()));}}
    private void requestLocation(){if(!allowed()){requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},LOCATION);return;}startLocation();}
    private void startLocation(){if(listening||lm==null)return;boolean any=false;for(String p:new String[]{LocationManager.GPS_PROVIDER,LocationManager.NETWORK_PROVIDER}){try{if(lm.isProviderEnabled(p)){lm.requestLocationUpdates(p,1000,0,listener,Looper.getMainLooper());any=true;Location last=lm.getLastKnownLocation(p);if(last!=null&&Math.abs(System.currentTimeMillis()-last.getTime())<=MAX_AGE&&(fix==null||last.getTime()>fix.getTime()))fix=last;}}catch(SecurityException|IllegalArgumentException ignored){}}
        listening=any;showLocation();if(!any)message.setText("Turn on Location in Android settings and try again.");else{message.setText("Wait for Location ready before taking the photo.");handler.postDelayed(()->{showLocation();if(fresh()==null&&listening)message.setText("Still waiting for GPS. Try outdoors or near a window.");},15000);}
    }
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] grants){super.onRequestPermissionsResult(request,permissions,grants);if(request==LOCATION||request==CAMERA_PERMISSION){if(allowed())startLocation();else message.setText("Location permission denied. Photos can still be taken without GPS.");}if(request==CAMERA_PERMISSION){openCamera();}}
    private void stopLocation(){if(lm!=null)try{lm.removeUpdates(listener);}catch(Exception ignored){}listening=false;}
    @Override protected void onResume(){super.onResume();if(allowed())startLocation();if(preview!=null&&preview.getVisibility()!=View.VISIBLE)openCamera();}
    @Override protected void onPause(){super.onPause();stopLocation();releaseCamera();}
    @Override protected void onSaveInstanceState(Bundle b){super.onSaveInstanceState(b);b.putParcelable("captureFix",captureFix);b.putLong("launchTime",launchTime);b.putBoolean("capturing",capturing);}
    private void takePhoto(){if(preview.getVisibility()==View.VISIBLE){launchCamera(null);return;}if(checkSelfPermission(Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED){requestPermissions(new String[]{Manifest.permission.CAMERA},CAMERA_PERMISSION);return;}Location f=fresh();if(f==null){new AlertDialog.Builder(this).setTitle("No recent GPS fix").setMessage("Get a location first, or take the photo with GPS unavailable.").setPositiveButton("Get location",(d,w)->requestLocation()).setNegativeButton("Take without GPS",(d,w)->launchCamera(null)).setNeutralButton("Cancel",null).show();}else launchCamera(f);}
    private void releaseCamera(){ Camera old=camera;camera=null;capturing=false;if(old!=null){try{old.stopPreview();}catch(Exception ignored){}try{old.release();}catch(Exception ignored){}}}
    private void openCamera(){if(!surfaceReady||camera!=null||capturing)return;if(checkSelfPermission(Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED){if(message!=null)message.setText("Camera permission required. Tap Take photo to grant it.");return;}if(preview!=null&&preview.getVisibility()==View.VISIBLE)return;try{
        Camera.CameraInfo info=new Camera.CameraInfo();cameraIndex=0;for(int n=0;n<Camera.getNumberOfCameras();n++){Camera.getCameraInfo(n,info);if(info.facing==Camera.CameraInfo.CAMERA_FACING_BACK){cameraIndex=n;break;}}
        camera=Camera.open(cameraIndex);Camera.getCameraInfo(cameraIndex,info);camera.setDisplayOrientation(info.facing==Camera.CameraInfo.CAMERA_FACING_FRONT?(360-(info.orientation+0)%360)%360:(info.orientation+360)%360);
        Camera.Parameters params=camera.getParameters();List<Camera.Size> sizes=params.getSupportedPictureSizes();Camera.Size best=null;if(sizes!=null)for(Camera.Size sz:sizes){if(best==null||(long)sz.width*sz.height>(long)best.width*best.height)best=sz;}if(best!=null)params.setPictureSize(best.width,best.height);
        List<String> focus=params.getSupportedFocusModes();if(focus!=null&&focus.contains(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE))params.setFocusMode(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE);params.setJpegQuality(95);params.setRotation(info.orientation);camera.setParameters(params);
        camera.setPreviewDisplay(holder);camera.startPreview();take.setEnabled(true);cameraSurface.setVisibility(View.VISIBLE);liveOverlay.setVisibility(View.VISIBLE);
    }catch(Exception e){releaseCamera();if(message!=null)message.setText("Camera unavailable. Close other camera apps and try again.");}}
    private void launchCamera(Location f){if(checkSelfPermission(Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED){requestPermissions(new String[]{Manifest.permission.CAMERA},CAMERA_PERMISSION);return;}if(capturing)return;if(preview.getVisibility()==View.VISIBLE){preview.setImageDrawable(null);preview.setVisibility(View.GONE);liveOverlay.setVisibility(View.VISIBLE);save.setVisibility(View.GONE);share.setVisibility(View.GONE);take.setText("Take photo");openCamera();message.setText("Ready for another photo.");return;}if(camera==null){openCamera();if(camera==null)return;}captureFix=f;launchTime=System.currentTimeMillis();capturing=true;take.setEnabled(false);
        try{camera.takePicture(null,null,(data,source)->{File file=new File(getCacheDir(),"capture.jpg");try{try(FileOutputStream out=new FileOutputStream(file)){out.write(data);}Bitmap raw=decode(file);if(raw==null)throw new IOException("Empty image");Location p=captureFix;if(p!=null&&!StampRules.isFresh(p.getTime(),launchTime))p=null;makeStamp(raw,p,launchTime,false);raw.recycle();message.setText(p!=null?"Photo ready. Check the stamp, then save.":"Photo ready. GPS was unavailable.");}catch(Exception ex){message.setText("Could not process the photo. Please try again.");}finally{file.delete();releaseCamera();take.setEnabled(true);if(preview.getVisibility()!=View.VISIBLE)openCamera();}});}catch(Exception e){releaseCamera();take.setEnabled(true);message.setText("Capture failed. Try again.");openCamera();}}
    private Bitmap decode(File f)throws IOException{BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;BitmapFactory.decodeFile(f.getAbsolutePath(),o);int sample=1;while(Math.max(o.outWidth,o.outHeight)/sample>3000)sample*=2;o.inJustDecodeBounds=false;o.inSampleSize=sample;Bitmap b=BitmapFactory.decodeFile(f.getAbsolutePath(),o);if(b==null)return null;int orientation=new ExifInterface(f.getAbsolutePath()).getAttributeInt(ExifInterface.TAG_ORIENTATION,1);Matrix m=new Matrix();switch(orientation){case 2:m.setScale(-1,1);break;case 3:m.setRotate(180);break;case 4:m.setScale(1,-1);break;case 5:m.setRotate(90);m.postScale(-1,1);break;case 6:m.setRotate(90);break;case 7:m.setRotate(-90);m.postScale(-1,1);break;case 8:m.setRotate(-90);break;}Bitmap rotated=Bitmap.createBitmap(b,0,0,b.getWidth(),b.getHeight(),m,true);if(rotated!=b)b.recycle();return rotated;}
    private void sample(){Bitmap b=Bitmap.createBitmap(1200,900,Bitmap.Config.ARGB_8888);Canvas cv=new Canvas(b);Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);p.setShader(new LinearGradient(0,0,0,900,0xff75b1cb,0xffdae8d5,Shader.TileMode.CLAMP));cv.drawRect(0,0,1200,900,p);p.setShader(null);p.setColor(0xff6d927a);Path path=new Path();path.moveTo(0,700);path.lineTo(380,300);path.lineTo(750,610);path.lineTo(990,350);path.lineTo(1200,550);path.lineTo(1200,900);path.lineTo(0,900);path.close();cv.drawPath(path,p);p.setColor(Color.WHITE);p.setTextSize(54);cv.drawText("SAMPLE",50,90,p);Location fictional=new Location("sample");fictional.setLatitude(8.713913);fictional.setLongitude(77.756653);fictional.setAccuracy(12);fictional.setTime(System.currentTimeMillis());makeStamp(b,fictional,System.currentTimeMillis(),true);b.recycle();message.setText("Sample only. No actual location was used.");}
    private void makeStamp(Bitmap raw,Location loc,long when,boolean sample){preview.setImageDrawable(null);if(stamped!=null)stamped.recycle();saved=null;isSample=sample;stamped=raw.copy(Bitmap.Config.ARGB_8888,true);Canvas cv=new Canvas(stamped);Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);float font=Math.max(14,stamped.getWidth()*.032f),line=font*1.42f,pad=font*.65f;ArrayList<String> rows=new ArrayList<>();rows.add(sample?"SAMPLE PHOTO • fictional GPS":"GPS CAMERA");rows.add(loc==null?"GPS: unavailable":"GPS: "+coords(loc));rows.add(loc==null?"No recent location fix":"Accuracy ±"+Math.round(loc.getAccuracy())+" m • Fix: "+dt(loc.getTime()));rows.add("Photo / stamp: "+dt(when));String n=note.getText().toString().trim();if(!n.isEmpty())rows.add("Place: "+n);float top=Math.max(0,stamped.getHeight()-line*rows.size()-2*pad);p.setColor(0xcc000000);cv.drawRect(0,top,stamped.getWidth(),stamped.getHeight(),p);p.setColor(Color.WHITE);for(int i=0;i<rows.size();i++){p.setTypeface(i==0?Typeface.DEFAULT_BOLD:Typeface.DEFAULT);p.setTextSize(font);float vw=p.measureText(rows.get(i));if(vw>stamped.getWidth()-2*pad)p.setTextSize(font*(stamped.getWidth()-2*pad)/vw);cv.drawText(rows.get(i),pad,top+pad-p.ascent()+i*line,p);}releaseCamera();preview.setImageBitmap(stamped);preview.setVisibility(View.VISIBLE);liveOverlay.setVisibility(View.GONE);take.setEnabled(true);take.setText("Take another photo");save.setVisibility(View.VISIBLE);share.setVisibility(View.VISIBLE);save.setEnabled(true);save.setText("Save to gallery");}
    private void savePhoto(boolean shouldShare){if(stamped==null||stamped.isRecycled())return;if(saved==null){Uri uri=null;try{ContentValues values=new ContentValues();values.put(MediaStore.Images.Media.DISPLAY_NAME,(isSample?"gps-sample-":"gps-photo-")+System.currentTimeMillis()+".jpg");values.put(MediaStore.Images.Media.MIME_TYPE,"image/jpeg");values.put(MediaStore.Images.Media.RELATIVE_PATH,Environment.DIRECTORY_PICTURES+"/GPS Camera");values.put(MediaStore.Images.Media.IS_PENDING,1);uri=getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,values);if(uri==null)throw new IOException("Gallery unavailable");try(OutputStream out=getContentResolver().openOutputStream(uri)){if(out==null||!stamped.compress(Bitmap.CompressFormat.JPEG,94,out))throw new IOException("Write failed");}values.clear();values.put(MediaStore.Images.Media.IS_PENDING,0);getContentResolver().update(uri,values,null,null);saved=uri;save.setText("Saved to gallery");message.setText("Saved in Pictures / GPS Camera.");}catch(Exception e){if(uri!=null)getContentResolver().delete(uri,null,null);message.setText("Could not save photo. Check available storage and try again.");return;}}if(shouldShare){Intent i=new Intent(Intent.ACTION_SEND);i.setType("image/jpeg");i.putExtra(Intent.EXTRA_STREAM,saved);i.setClipData(ClipData.newRawUri("photo",saved));i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);startActivity(Intent.createChooser(i,"Share GPS photo"));}}
    @Override protected void onDestroy(){stopLocation();handler.removeCallbacksAndMessages(null);releaseCamera();preview.setImageDrawable(null);if(stamped!=null)stamped.recycle();super.onDestroy();}
}

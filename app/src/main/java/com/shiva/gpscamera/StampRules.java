package com.shiva.gpscamera;

import java.util.Locale;

public final class StampRules {
    public static final long GPS_MAX_AGE_MS=120000L;
    private StampRules(){}
    public static boolean isFresh(long fixTime,long captureTime){
        return fixTime > 0 && captureTime >= fixTime && captureTime-fixTime <= GPS_MAX_AGE_MS;
    }
    public static String coordinates(double lat,double lon){
        if(!Double.isFinite(lat)||!Double.isFinite(lon)||lat < -90||lat > 90||lon < -180||lon > 180) throw new IllegalArgumentException("Invalid GPS coordinates");
        return String.format(Locale.US,"%.6f, %.6f",lat,lon);
    }
}

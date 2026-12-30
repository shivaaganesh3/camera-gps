package com.shiva.gpscamera;
public final class StampRulesTest {
    static int count=0;
    static void check(boolean pass,String label){if(!pass)throw new AssertionError(label);count++;System.out.println("PASS "+label);}
    static boolean invalid(double latitude,double longitude){try{StampRules.coordinates(latitude,longitude);return false;}catch(IllegalArgumentException e){return true;}}
    public static void main(String[] args){
        long t=1_000_000L;
        check(StampRules.isFresh(t,t),"fresh at capture");
        check(StampRules.isFresh(t,t+120000),"fresh at boundary");
        check(!StampRules.isFresh(t,t+120001),"stale fix omitted");
        check(!StampRules.isFresh(t+1,t),"future fix omitted");
        check(!StampRules.isFresh(0,t),"missing fix omitted");
        check(StampRules.coordinates(8.713913,77.756653).equals("8.713913, 77.756653"),"coordinate format");
        check(StampRules.coordinates(-8.1,-77.2).equals("-8.100000, -77.200000"),"negative coordinates");
        check(invalid(91,0),"invalid latitude");
        check(invalid(0,181),"invalid longitude");
        check(invalid(Double.NaN,0),"NaN rejected");
        check(StampRules.coordinates(90,-180).equals("90.000000, -180.000000"),"valid boundary");
        System.out.println(count+" checks passed");
    }
}

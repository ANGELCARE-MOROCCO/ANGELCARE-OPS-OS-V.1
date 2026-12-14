package com.angelcare.kidflix;
import java.net.URI;
import java.util.Locale;

public final class KidFlixUrlPolicy {
    public static final String HOST = "my.angelcarehub.com";
    public static final String HOME = "https://" + HOST + "/kidflix";
    private KidFlixUrlPolicy() {}
    /** Explicit export route only; this does not broaden ordinary in-app navigation. */
    public static boolean allowsPdfDownload(String value) {
        if(value==null||value.length()>4096)return false;
        try {
            URI u=new URI(value);
            if(!"https".equals(u.getScheme())||!HOST.equals(u.getHost())||u.getRawUserInfo()!=null||u.getFragment()!=null||(u.getPort()!=-1&&u.getPort()!=443)||!"/api/kidflix/pdf-compat".equals(u.getRawPath()))return false;
            java.util.Map<String,String> q=new java.util.HashMap<>();
            String query=u.getRawQuery();if(query==null)return false;
            for(String pair:query.split("&",-1)){
                String[] kv=pair.split("=",2);if(kv.length!=2)return false;
                String k=java.net.URLDecoder.decode(kv[0],"UTF-8"),v=java.net.URLDecoder.decode(kv[1],"UTF-8");
                if(q.put(k,v)!=null)return false;
            }
            String uuid="[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}";
            return q.size()==6&&"download".equals(q.get("mode"))&&q.getOrDefault("locale","").matches("en|fr|ar")&&q.getOrDefault("key","").matches("[a-z0-9][a-z0-9._-]{1,119}")&&q.getOrDefault("asset","").matches(uuid)&&q.getOrDefault("release","").matches(uuid)&&q.getOrDefault("output","").matches("[A-Za-z0-9._-]{1,120}");
        }catch(Exception ignored){return false;}
    }
    public static boolean allows(String value) {
        if (value == null || value.length() > 8192) return false;
        try {
            URI u = new URI(value);
            if (!"https".equalsIgnoreCase(u.getScheme()) || !HOST.equalsIgnoreCase(u.getHost()) ||
                    u.getRawUserInfo() != null || (u.getPort() != -1 && u.getPort() != 443) || u.isOpaque()) return false;
            String raw = u.getRawPath(), p = u.getPath();
            if (raw == null || p == null || !raw.equals(u.normalize().getRawPath())) return false;
            String lower = raw.toLowerCase(Locale.ROOT);
            if (lower.contains("%2f") || lower.contains("%5c") || lower.contains("%2e") ||
                    lower.contains("%25") || p.contains("\\") || p.contains("//") || p.contains(";")) return false;
            for (String segment : p.split("/", -1)) {
                if (segment.equals(".") || segment.equals("..")) return false;
                for (int i=0;i<segment.length();i++) if (Character.isISOControl(segment.charAt(i))) return false;
            }
            return p.equals("/kidflix") || p.startsWith("/kidflix/");
        } catch (Exception ignored) { return false; }
    }
}

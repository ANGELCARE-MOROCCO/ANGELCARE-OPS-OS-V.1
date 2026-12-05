package com.angelcare.kidflix;
import java.net.URI;
import java.util.Locale;

public final class KidFlixUrlPolicy {
    public static final String HOST = "my.angelcarehub.com";
    public static final String HOME = "https://" + HOST + "/kidflix";
    private KidFlixUrlPolicy() {}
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

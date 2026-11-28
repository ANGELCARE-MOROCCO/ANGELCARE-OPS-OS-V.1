package com.angelcare.carelink.staff;

import java.net.URI;

final class CareLinkTlsDiagnostic {
    private CareLinkTlsDiagnostic() {}
    static String safeHost(String url) {
        try {
            String host=new URI(url).getHost();
            return host!=null && host.matches("[A-Za-z0-9.:-]{1,253}")?host:"hôte inconnu";
        } catch(Exception e) { return "hôte inconnu"; }
    }
    static boolean sameDocument(String left,String right) {
        if(left==null||right==null)return false;
        try {
            URI a=new URI(left),b=new URI(right);
            return new URI(a.getScheme(),a.getRawAuthority(),a.getRawPath(),a.getRawQuery(),null)
                .equals(new URI(b.getScheme(),b.getRawAuthority(),b.getRawPath(),b.getRawQuery(),null));
        } catch(Exception e) {return false;}
    }
    static String describe(int code,String url) {
        String reason;
        switch(code) {
            case 0: reason="certificat pas encore valide";break;
            case 1: reason="certificat expiré";break;
            case 2: reason="nom d’hôte non conforme";break;
            case 3: reason="autorité non reconnue";break;
            case 4: reason="date du certificat invalide";break;
            case 5: reason="certificat invalide";break;
            default: reason="erreur TLS";break;
        }
        return "TLS-"+code+" · "+safeHost(url)+" · "+reason;
    }
}

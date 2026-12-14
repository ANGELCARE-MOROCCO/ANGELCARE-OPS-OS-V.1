package com.angelcare.kidflix;
import org.junit.Test;
import static org.junit.Assert.*;
public class KidFlixUrlPolicyTest {
 @Test public void permitsCurrentAndFutureRoutes(){for(String p:new String[]{"/kidflix","/kidflix/","/kidflix/en","/kidflix/fr/experience/abc","/kidflix/ar/explore","/kidflix/future-page","/kidflix/fr?q=1#player"})assertTrue(p,KidFlixUrlPolicy.allows("https://my.angelcarehub.com"+p));}
 @Test public void rejectsOtherPathsAndOrigins(){for(String u:new String[]{"https://my.angelcarehub.com","https://my.angelcarehub.com/kidflix-other","https://my.angelcarehub.com/admin","https://my.angelcarehub.com/angelcare-marketplace","https://my.angelcarehub.com/carelink","https://my.angelcarehub.com/sanila","http://my.angelcarehub.com/kidflix","https://my.angelcarehub.com.evil.com/kidflix","https://evil.com/kidflix","https://evil.com@my.angelcarehub.com/kidflix","https://my.angelcarehub.com:444/kidflix","javascript:alert(1)","intent://my.angelcarehub.com/kidflix","file:///kidflix","data:text/html,hi"})assertFalse(u,KidFlixUrlPolicy.allows(u));}
 @Test public void rejectsTraversalAndAmbiguousPaths(){for(String p:new String[]{"/kidflix/../admin","/kidflix/./fr","/kidflix/%2e%2e/admin","/kidflix/%2fadmin","/kidflix/%252e%252e/admin","/kidflix/%5cadmin","/kidflix//fr","/kidflix/fr;foo","/kidflix/%00","/kidflix/%0a"})assertFalse(p,KidFlixUrlPolicy.allows("https://my.angelcarehub.com"+p));assertFalse(KidFlixUrlPolicy.allows(null));}
 @Test public void permitsOnlyExplicitPublishedPdfExports(){
  String u="https://my.angelcarehub.com/api/kidflix/pdf-compat?locale=en&key=qa-pdf&release=22222222-2222-4222-8222-222222222222&asset=44444444-4444-4444-8444-444444444444&mode=download&output=whole-pdf";
  assertTrue(KidFlixUrlPolicy.allowsPdfDownload(u));
  assertFalse(KidFlixUrlPolicy.allows(u));
  for(String bad:new String[]{u.replace("https:","http:"),u.replace("my.angelcarehub.com","evil.com"),u.replace("mode=download","mode=view"),u+"&mode=download",u+"&other=1",u+"#x",u.replace("output=whole-pdf","output=")})assertFalse(bad,KidFlixUrlPolicy.allowsPdfDownload(bad));
 }
}

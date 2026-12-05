package com.angelcare.carelink.staff;
import org.junit.Test;
import static org.junit.Assert.*;
public class CareLinkUrlPolicyTest {
    @Test public void acceptsCurrentAndFutureRoutes() {
        for(String path:new String[]{"/carelink","/carelink/","/carelink/login?next=%2Fcarelink","/carelink/missions/123","/carelink/lxyzeoror","/carelink/zzzzxxxxxrrr","/carelink/future/a/b?x=1#section"}) assertTrue(path,CareLinkUrlPolicy.allows("https://ops.angelcarehub.com"+path));
    }
    @Test public void blocksEscapeRoutes() {
        for(String url:new String[]{"https://ops.angelcarehub.com","https://ops.angelcarehub.com/carelink-ops","https://ops.angelcarehub.com/carelinkother","https://ops.angelcarehub.com/login","https://ops.angelcarehub.com/admin","https://ops.angelcarehub.com/api/carelink","https://ops.angelcarehub.com/carelink/../admin","https://ops.angelcarehub.com/carelink/%2e%2e/admin","https://ops.angelcarehub.com/carelink/%252e%252e/admin","https://ops.angelcarehub.com/carelink/%2fadmin","https://ops.angelcarehub.com/carelink//admin","http://ops.angelcarehub.com/carelink","https://ops.angelcarehub.com.evil.test/carelink","https://ops.angelcarehub.com@evil.test/carelink","https://ops.angelcarehub.com:444/carelink","https://my.angelcarehub.com/carelink","javascript:alert(1)","file:///carelink","intent://carelink"}) assertFalse(url,CareLinkUrlPolicy.allows(url));
    }
}

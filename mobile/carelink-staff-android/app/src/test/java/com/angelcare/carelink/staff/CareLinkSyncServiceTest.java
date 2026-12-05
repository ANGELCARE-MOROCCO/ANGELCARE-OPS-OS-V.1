package com.angelcare.carelink.staff;
import org.junit.Test;
import static org.junit.Assert.*;
public class CareLinkSyncServiceTest {
 @Test public void cookieSelection(){assertEquals("abc",CareLinkSyncService.sessionToken("x=y; angelcare_ops_session=abc; z=w"));assertNull(CareLinkSyncService.sessionToken("x=y"));assertNull(CareLinkSyncService.sessionToken("angelcare_ops_session="));assertNull(CareLinkSyncService.sessionToken(null));}
 @Test public void interval(){assertEquals(10L,CareLinkSyncService.INTERVAL_MINUTES);}
}

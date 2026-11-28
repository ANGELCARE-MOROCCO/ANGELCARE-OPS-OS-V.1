package com.angelcare.carelink.staff;
import org.junit.Test;
import static org.junit.Assert.*;
public class CareLinkTlsDiagnosticTest {
 @Test public void separatesMainFromResource() {
   String main="https://ops.angelcarehub.com/carelink/login?next=%2Fcarelink";
   assertTrue(CareLinkTlsDiagnostic.sameDocument(main,main+"#login"));
   assertFalse(CareLinkTlsDiagnostic.sameDocument("https://ops.angelcarehub.com/_next/image",main));
   assertFalse(CareLinkTlsDiagnostic.sameDocument("https://other.example/carelink/login",main));
   assertFalse(CareLinkTlsDiagnostic.sameDocument(null,main));
 }
 @Test public void diagnosticDoesNotExposeQueryOrCredentials() {
   assertEquals("TLS-3 · ops.angelcarehub.com · autorité non reconnue",CareLinkTlsDiagnostic.describe(3,"https://ops.angelcarehub.com/carelink/login?secret=abc"));
   assertEquals("hôte inconnu",CareLinkTlsDiagnostic.safeHost("invalid"));
 }
}

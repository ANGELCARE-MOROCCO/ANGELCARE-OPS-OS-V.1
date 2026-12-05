package com.angelcare.kidflix;
import org.junit.Test;
import static org.junit.Assert.*;
public class KidFlixTlsDiagnosticTest {
 @Test public void separatesMainFromResource() {
   String main="https://my.angelcarehub.com/kidflix/login?next=%2Fcarelink";
   assertTrue(KidFlixTlsDiagnostic.sameDocument(main,main+"#login"));
   assertFalse(KidFlixTlsDiagnostic.sameDocument("https://my.angelcarehub.com/_next/image",main));
   assertFalse(KidFlixTlsDiagnostic.sameDocument("https://other.example/kidflix/login",main));
   assertFalse(KidFlixTlsDiagnostic.sameDocument(null,main));
 }
 @Test public void diagnosticDoesNotExposeQueryOrCredentials() {
   assertEquals("TLS-3 · my.angelcarehub.com · autorité non reconnue",KidFlixTlsDiagnostic.describe(3,"https://my.angelcarehub.com/kidflix/login?secret=abc"));
   assertEquals("hôte inconnu",KidFlixTlsDiagnostic.safeHost("invalid"));
 }
}

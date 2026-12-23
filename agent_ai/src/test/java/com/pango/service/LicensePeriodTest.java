package com.pango.service;

import com.pango.exception.MyException;
import com.pango.entity.DtoLicenseApplication;
import com.pango.mapper.MapperLicenseApplication;
import org.springframework.test.util.ReflectionTestUtils;
import com.pango.mapper.MapperLicenseApplication.LicensePeriod;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Collections;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class LicensePeriodTest {
    private final LocalDateTime start = LocalDateTime.of(2024, 2, 29, 10, 30);

    private LicensePeriod period(int status, int years) {
        LicensePeriod row = new LicensePeriod();
        row.setStatus(status);
        row.setDurationYears(years);
        row.setStartsAt(start);
        return row;
    }

    @Test void sameMacIsCheckedOnlyForTheSubmittingAccount() {
        MapperLicenseApplication mapper = mock(MapperLicenseApplication.class);
        ServiceLicenseApplication service = new ServiceLicenseApplication();
        ReflectionTestUtils.setField(service, "baseMapper", mapper);
        String mac = "AA-BB-CC-DD-EE-FF";
        when(mapper.periods(42L, mac, null)).thenReturn(Collections.singletonList(period(1, 1)));
        DtoLicenseApplication first = new DtoLicenseApplication().setMacAddress(mac).setUserinfoId(42L);
        DtoLicenseApplication second = new DtoLicenseApplication().setMacAddress(mac).setUserinfoId(43L);
        assertThrows(MyException.class, () -> service.submit(first, null));
        when(mapper.insert(second)).thenReturn(1);
        service.submit(second, null);
        verify(mapper).periods(43L, mac, null);
        verify(mapper).insert(second);
    }

    @Test void expiresAtUploadAnniversary() {
        for (int years = 1; years <= 3; years++) {
            LocalDateTime expiry = LocalDateTime.of(2024 + years, 2, 28, 10, 30);
            LicensePeriod row = period(2, years);
            assertThrows(MyException.class, () -> ServiceLicenseApplication.checkPeriods(
                    Collections.singletonList(row), expiry.minusSeconds(1)));
            ServiceLicenseApplication.checkPeriods(Collections.singletonList(row), expiry);
        }
    }

    @Test void latestExpiryWinsAndPendingNeverExpires() {
        MyException error = assertThrows(MyException.class, () -> ServiceLicenseApplication.checkPeriods(
                Arrays.asList(period(2, 3), period(2, 1)), start.plusYears(2)));
        assertTrue(error.getMessage().contains("2027-02-28 10:30:00"));
        for (int status : new int[]{0, 1}) {
            assertThrows(MyException.class, () -> ServiceLicenseApplication.checkPeriods(
                    Collections.singletonList(period(status, 1)), start.plusYears(5)));
        }
    }
}

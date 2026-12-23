package com.pango.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.pango.entity.DtoLicenseApplication;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import java.time.LocalDateTime;
import java.util.List;

public interface MapperLicenseApplication extends BaseMapper<DtoLicenseApplication> {
    @org.apache.ibatis.annotations.Insert("INSERT INTO dto_license_mac_lock(mac_address) VALUES(#{mac}) " +
            "ON DUPLICATE KEY UPDATE mac_address=mac_address")
    void lockMac(@org.apache.ibatis.annotations.Param("mac") String mac);

    @lombok.Data
    class LicensePeriod {
        private int status;
        private int durationYears;
        private LocalDateTime startsAt;
    }

    // Older approvals may predate file delivery. Only those without a usable upload use uptime.
    @Select("SELECT a.status, a.duration_years AS durationYears, " +
            "COALESCE((SELECT f.uploaded_at FROM dto_license_file f " +
            "WHERE f.application_id=a.id AND a.status=2 " +
            "AND f.state NOT IN ('cancelled','duplicate','unmatched','conflict') " +
            "ORDER BY f.uploaded_at DESC LIMIT 1 FOR UPDATE), a.uptime) AS startsAt " +
            "FROM dto_license_application a WHERE a.userinfo_id=#{owner} AND a.owner_verified=1 " +
            "AND a.mac_address=#{mac} AND a.status IN (0,1,2) " +
            "AND (#{editId} IS NULL OR a.id != #{editId}) FOR UPDATE")
    List<LicensePeriod> periods(@Param("owner") long owner, @Param("mac") String mac,
                                @Param("editId") Long editId);
}

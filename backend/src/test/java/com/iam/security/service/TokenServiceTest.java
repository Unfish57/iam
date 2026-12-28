package com.iam.security.service;

import static org.junit.jupiter.api.Assertions.*;

import com.iam.api.domain.SysUser;
import com.iam.api.model.LoginUser;

import org.junit.jupiter.api.Test;

import java.util.Set;

class TokenServiceTest {
    @Test
    void sharedSessionHoldsIdentityAndTimingWithoutCredentialsOrStalePermissions() {
        var user = new SysUser(29L);
        user.setPassword("test-only");
        var source = new LoginUser();
        source.setSysUser(user);
        source.setUserid(user.getUserId());
        source.setUsername("example");
        source.setToken("example-id");
        source.setRoles(Set.of("reader"));
        source.setPermissions(Set.of("demo"));
        source.setLoginTime(100L);
        source.setExpireTime(200L);
        var session = TokenService.sessionRecord(source);
        assertEquals(source.getToken(), session.getToken());
        assertEquals(source.getUserid(), session.getUserid());
        assertEquals(source.getUsername(), session.getUsername());
        assertEquals(100L, session.getLoginTime());
        assertEquals(200L, session.getExpireTime());
        assertNull(session.getSysUser());
        assertNull(session.getRoles());
        assertNull(session.getPermissions());
    }
}

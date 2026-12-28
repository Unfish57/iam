package com.iam.common.datascope;

import static org.junit.jupiter.api.Assertions.*;

import com.iam.api.domain.SysRole;
import com.iam.api.domain.SysUser;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

class DataScopeTest {
    private static final String LIST = "system:user:list";

    private static SysRole role(long id, String scope) {
        var role = new SysRole();
        role.setRoleId(id);
        role.setAppCode("iam");
        role.setStatus("0");
        role.setPermissions(Set.of(LIST));
        role.setDataScope(scope);
        return role;
    }

    @Test
    void scopesAreUnitedOnlyForRelevantRoles() {
        var user = new SysUser(30L);
        user.setDeptId(42L);
        user.setRoles(List.of(role(2, "2"), role(3, "2"), role(4, "4"), role(5, "3"), role(6, "5")));
        var scope = DataScope.resolve(user, LIST);
        assertFalse(scope.unrestricted());
        assertEquals(Set.of(2L, 3L), scope.customRoles());
        assertEquals(42L, scope.department());
        assertTrue(scope.descendants());
        assertEquals(30L, scope.owner());
    }

    @Test
    void inactiveUnrelatedAndUnknownRolesDoNotWidenAccess() {
        var user = new SysUser(30L);
        var disabled = role(2, "1");
        disabled.setStatus("1");
        var unrelated = role(3, "1");
        unrelated.setPermissions(Set.of("system:user:query"));
        var business = role(4, "1");
        business.setAppCode("wms");
        user.setRoles(List.of(disabled, unrelated, business, role(5, null), role(6, "0")));
        assertEquals(new DataScope(false, null, null, false, Set.of()), DataScope.resolve(user, LIST));
        assertFalse(DataScope.resolve(null, LIST).unrestricted());
    }

    @Test
    void fullScopeRequiresTheMatchingOperationOrAdmin() {
        var user = new SysUser(30L);
        user.setRoles(List.of(role(2, "1")));
        assertTrue(DataScope.resolve(user, LIST).unrestricted());
        assertFalse(DataScope.resolve(user, "system:user:export").unrestricted());
        assertFalse(DataScope.resolve(user, null).unrestricted());
        assertTrue(DataScope.resolve(new SysUser(1L), null).unrestricted());
    }
}

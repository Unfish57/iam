package com.iam.common.core.utils;

import static org.junit.jupiter.api.Assertions.*;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.iam.api.domain.SysUser;
import com.iam.common.core.exception.ServiceException;
import com.iam.common.core.web.page.PageDomain;

import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.util.List;

class PageUtilsTest {
    @BeforeAll
    static void metadata() {
        var builder = new MapperBuilderAssistant(new MybatisConfiguration(), "pagination-test");
        builder.setCurrentNamespace("pagination.test");
        TableInfoHelper.initTableInfo(builder, SysUser.class);
    }

    @Test
    void preservesTableContractAndUsesExplicitPage() {
        PageDomain request = new PageDomain();
        request.setPageNum(3);
        request.setPageSize(4);
        request.setOrderByColumn("userName");
        request.setIsAsc("descending");
        var page = PageUtils.page(SysUser.class, request);
        assertEquals(8, page.offset());
        assertEquals("user_name", page.orders().getFirst().getColumn());
        assertFalse(page.orders().getFirst().isAsc());
        page.setTotal(9);
        page.setRecords(List.of(new SysUser(8L)));
        var table = PageUtils.table(page);
        assertEquals(9, table.getTotal());
        assertEquals(1, table.getRows().size());
        assertEquals(200, table.getCode());
        assertTrue(PageUtils.page(SysUser.class, new PageDomain()).orders().isEmpty());
    }

    @Test
    void onlyMappedAndSelectableColumnsAreSortable() {
        PageDomain request = new PageDomain();
        for (var field : List.of("password", "openId", "roleIds", "userName,other", "notAColumn")) {
            request.setOrderByColumn(field);
            assertThrows(ServiceException.class, () -> PageUtils.page(SysUser.class, request));
        }
        request.setOrderByColumn("userId");
        request.setIsAsc("unknown");
        assertThrows(ServiceException.class, () -> PageUtils.page(SysUser.class, request));
    }

    @Test
    void negativeSizeCannotDisablePhysicalPagination() {
        PageDomain request = new PageDomain();
        for (int size : new int[]{-1, 0, 1001}) {
            request.setPageSize(size);
            assertThrows(ServiceException.class, () -> PageUtils.page(SysUser.class, request));
        }
        request.setPageSize(1000);
        assertEquals(1000, PageUtils.page(SysUser.class, request).getSize());
        request.setPageNum(0);
        assertThrows(ServiceException.class, () -> PageUtils.page(SysUser.class, request));
    }
}

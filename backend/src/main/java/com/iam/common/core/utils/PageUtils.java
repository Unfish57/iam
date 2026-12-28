package com.iam.common.core.utils;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.metadata.OrderItem;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.iam.common.core.constant.HttpStatus;
import com.iam.common.core.exception.ServiceException;
import com.iam.common.core.web.page.PageDomain;
import com.iam.common.core.web.page.TableDataInfo;
import com.iam.common.core.web.page.TableSupport;

/**
 * 把管理端的 pageNum/pageSize 协议转换为 MyBatis-Plus 分页参数。
 */
public final class PageUtils {
    private static final int MAX_SIZE = 1000;

    private PageUtils() {
    }

    public static <T> Page<T> page(Class<T> entity) {
        return page(entity, TableSupport.getPageDomain());
    }

    static <T> Page<T> page(Class<T> entity, PageDomain params) {
        int number = params.getPageNum();
        int size = params.getPageSize();
        if (number < 1 || size < 1 || size > MAX_SIZE) {
            throw new ServiceException("页码必须为正数，每页应为 1 至 " + MAX_SIZE + " 条", 400);
        }
        var page = new Page<T>(number, size);
        // 联表受部门和角色过滤约束，计数保留原查询的 DISTINCT 和 JOIN。
        page.setOptimizeJoinOfCountSql(false);
        if (StringUtils.isNotBlank(params.getOrderByColumn())) {
            String name = StringUtils.toUnderScoreCase(params.getOrderByColumn());
            var table = TableInfoHelper.getTableInfo(entity);
            if (table == null || !(name.equals(table.getKeyColumn()) || table.getFieldList().stream()
                .anyMatch(field -> field.isSelect() && name.equals(field.getColumn())))) {
                throw new ServiceException("不支持该排序字段", 400);
            }
            boolean desc = "desc".equalsIgnoreCase(params.getIsAsc());
            if (!desc && !"asc".equalsIgnoreCase(params.getIsAsc())) {
                throw new ServiceException("排序方向应为 asc 或 desc", 400);
            }
            page.addOrder(desc ? OrderItem.desc(name) : OrderItem.asc(name));
        }
        return page;
    }

    public static TableDataInfo table(IPage<?> page) {
        var result = new TableDataInfo(page.getRecords(), page.getTotal());
        result.setCode(HttpStatus.SUCCESS);
        result.setMsg("查询成功");
        return result;
    }
}

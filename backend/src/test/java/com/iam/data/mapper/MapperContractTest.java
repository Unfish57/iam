package com.iam.data.mapper;

import static org.junit.jupiter.api.Assertions.*;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.mapper.Mapper;
import com.baomidou.mybatisplus.core.toolkit.GlobalConfigUtils;
import com.baomidou.mybatisplus.spring.MybatisSqlSessionFactoryBean;

import org.apache.ibatis.datasource.unpooled.UnpooledDataSource;
import org.apache.ibatis.io.ResolverUtil;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

import java.lang.reflect.Modifier;

/**
 * 离线解析实际 Mapper，确保清理 XML 后每个抽象方法仍有可执行的映射。
 */
class MapperContractTest {
    @Test
    void allMappersUsePlusAndResolveTheirStatements() throws Exception {
        var factory = new MybatisSqlSessionFactoryBean();
        factory.setDataSource(new UnpooledDataSource());
        factory.setGlobalConfig(GlobalConfigUtils.defaults().setSuperMapperClass(BaseMapper.class).setBanner(false));
        factory.setMapperLocations(new PathMatchingResourcePatternResolver().getResources("classpath*:mapper/**/*.xml"));
        var configuration = factory.getObject().getConfiguration();

        var candidates = new ResolverUtil<>().find(new ResolverUtil.IsA(Object.class), SysUserMapper.class.getPackageName());
        var mappers = candidates.getClasses().stream().filter(Class::isInterface).toList();
        assertTrue(mappers.contains(SysUserMapper.class));
        assertTrue(mappers.contains(SysUserRoleMapper.class));
        for (var mapper : mappers) {
            assertTrue(Mapper.class.isAssignableFrom(mapper), mapper.getName());
            if (!configuration.hasMapper(mapper)) {
                configuration.addMapper(mapper);
            }
        }

        for (var mapper : mappers) {
            var namespace = mapper.getName() + ".";
            // 联合主键关系表不能自动获得仅按单个 ID 查询、删除的通用方法。
            boolean singleId = BaseMapper.class.isAssignableFrom(mapper);
            assertEquals(singleId, configuration.hasStatement(namespace + "selectById"), namespace);
            assertEquals(singleId, configuration.hasStatement(namespace + "deleteById"), namespace);
            for (var method : mapper.getDeclaredMethods()) {
                if (Modifier.isAbstract(method.getModifiers())) {
                    var statement = namespace + method.getName();
                    assertTrue(configuration.hasStatement(statement), statement);
                }
            }
        }
    }
}

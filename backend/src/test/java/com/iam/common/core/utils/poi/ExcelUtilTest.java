package com.iam.common.core.utils.poi;

import com.iam.common.core.exception.UtilException;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

import static org.junit.jupiter.api.Assertions.*;

class ExcelUtilTest {
    @Test
    void rejectsInvalidWorkbookWithoutReturningParserDetails() {
        var failure = assertThrows(UtilException.class,
                () -> new ExcelUtil<>(String.class).importExcel(new ByteArrayInputStream(new byte[0])));
        assertNotNull(failure.getCause());
        assertEquals("导入失败，请核对 Excel 文件及模板", failure.getMessage());
    }

    @Test
    void canImportAfterAnUnknownSheet() throws Exception {
        var buffer = new ByteArrayOutputStream();
        try (var workbook = new XSSFWorkbook()) {
            workbook.createSheet("模板");
            workbook.write(buffer);
        }
        var importer = new ExcelUtil<>(String.class);
        assertThrows(IOException.class, () -> importer.importExcel(
                "缺失", new ByteArrayInputStream(buffer.toByteArray()), 0));
        assertTrue(importer.importExcel(new ByteArrayInputStream(buffer.toByteArray())).isEmpty());
    }
}

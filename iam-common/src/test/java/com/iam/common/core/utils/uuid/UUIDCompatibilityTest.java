package com.iam.common.core.utils.uuid;

import org.junit.jupiter.api.Test;

import java.io.ObjectStreamClass;
import java.io.ObjectStreamField;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class UUIDCompatibilityTest {
    @Test
    void preservesSerializationLayout() {
        ObjectStreamClass descriptor = ObjectStreamClass.lookup(UUID.class);
        assertEquals(-1185015143654744140L, descriptor.getSerialVersionUID());
        assertEquals(List.of("leastSigBits", "mostSigBits"),
                Arrays.stream(descriptor.getFields()).map(ObjectStreamField::getName).toList());
        assertTrue(Arrays.stream(descriptor.getFields()).allMatch(field -> field.getType() == long.class));
    }

    @Test
    void matchesStandardFormattingAndTimeBasedValues() {
        String text = "f81d4fae-7dec-11d0-a765-00a0c91e6bf6";
        java.util.UUID expected = java.util.UUID.fromString(text);
        UUID actual = UUID.fromString(text);
        assertEquals(expected.getMostSignificantBits(), actual.getMostSignificantBits());
        assertEquals(expected.getLeastSignificantBits(), actual.getLeastSignificantBits());
        assertEquals(text, actual.toString(false));
        assertEquals(text.replace("-", ""), actual.toString(true));
        assertEquals(expected.timestamp(), actual.timestamp());
        assertEquals(expected.clockSequence(), actual.clockSequence());
        assertEquals(expected.node(), actual.node());
        assertEquals(expected.hashCode(), actual.hashCode());
        assertEquals(actual, new UUID(actual.getMostSignificantBits(), actual.getLeastSignificantBits()));
        assertEquals(expected.compareTo(new java.util.UUID(0, 0)), actual.compareTo(new UUID(0, 0)));
        assertThrows(IllegalArgumentException.class, () -> UUID.fromString("invalid"));
    }

    @Test
    void delegatesNamedValuesAndRejectsTimeAccessOnRandomValues() {
        byte[] name = "iam".getBytes(StandardCharsets.UTF_8);
        assertEquals(java.util.UUID.nameUUIDFromBytes(name).toString(), UUID.nameUUIDFromBytes(name).toString());
        assertThrows(UnsupportedOperationException.class, UUID.randomUUID()::timestamp);
    }

    @Test
    void generatesV4ForEveryLegacyRandomEntryPoint() {
        for (UUID id : List.of(UUID.randomUUID(), UUID.fastUUID(), UUID.randomUUID(true), UUID.randomUUID(false))) {
            assertEquals(4, id.version());
            assertEquals(2, id.variant());
        }
        for (String text : List.of(IdUtils.randomUUID(), IdUtils.fastUUID())) {
            assertEquals(36, text.length());
            assertEquals(4, java.util.UUID.fromString(text).version());
        }
        for (String text : List.of(IdUtils.simpleUUID(), IdUtils.fastSimpleUUID())) {
            assertTrue(text.matches("[0-9a-f]{12}4[0-9a-f]{3}[89ab][0-9a-f]{15}"));
        }
    }
}

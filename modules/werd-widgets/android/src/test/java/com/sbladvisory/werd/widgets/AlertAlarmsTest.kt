package com.sbladvisory.werd.widgets

import org.junit.Assert.assertEquals
import org.junit.Test

class AlertAlarmsTest {
  @Test
  fun readsTheTimesItKeeps() {
    assertEquals(listOf(5L, 1790000000000L), AlertAlarms.read("5,1790000000000"))
    assertEquals(emptyList<Long>(), AlertAlarms.read(""))
    assertEquals(emptyList<Long>(), AlertAlarms.read(null))
  }
}

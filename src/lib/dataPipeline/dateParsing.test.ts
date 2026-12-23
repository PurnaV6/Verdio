import { describe, expect, it } from "vitest";
import { dateOrderEvidence, dayOfWeek, isStrictDate, parseStrictDate, toIsoDateString } from "./dateParsing";

describe("toIsoDateString accepts well-defined formats", () => {
  it.each([
    ["2024-03-05", "2024-03-05"],
    ["2024-3-5", "2024-03-05"],
    ["2024/03/05", "2024-03-05"],
    ["2024-03-05T10:00:00Z", "2024-03-05"],
    ["2024-03-05T10:00:00.123Z", "2024-03-05"],
    ["2024-03-05 10:00:00", "2024-03-05"],
    ["2024-03-05T23:30:00-05:00", "2024-03-06"],
    ["2024-03-05T00:30:00+02:00", "2024-03-04"],
    ["03/25/2024", "2024-03-25"],
    ["25/03/2024", "2024-03-25"],
    ["25.03.2024", "2024-03-25"],
    ["05.03.2024", "2024-03-05"],
    ["25-03-2024", "2024-03-25"],
    ["5 Mar 2024", "2024-03-05"],
    ["5 March 2024", "2024-03-05"],
    ["05-Mar-2024", "2024-03-05"],
    ["Mar 5, 2024", "2024-03-05"],
    ["March 5 2024", "2024-03-05"],
    ["Sept 5, 2024", "2024-09-05"],
    ["29 Feb 2024", "2024-02-29"],
    ["  2024-03-05  ", "2024-03-05"],
    ["25/03/2024 23:59", "2024-03-25"],
    ["5.3.2024 10:00", "2024-03-05"],
    ["5 Mar 2024 14:30", "2024-03-05"],
    ["Mar 5, 2024 2:30 PM", "2024-03-05"],
    ["2024-03", "2024-03-01"],
    ["2024/03", "2024-03-01"],
    ["2024-12", "2024-12-01"],
    ["03/2024", "2024-03-01"],
    ["3-2024", "2024-03-01"],
    ["Mar 2024", "2024-03-01"],
    ["March 2024", "2024-03-01"],
    ["Mar-2024", "2024-03-01"],
    ["Mar-24", "2024-03-01"],
    ["Sep-99", "1999-09-01"],
  ])("%s -> %s", (input, expected) => {
    expect(toIsoDateString(input)).toBe(expected);
  });
});

describe("numeric dates that can be read both ways", () => {
  it.each([
    ["05/03/2024", "2024-03-05", "2024-05-03"],
    ["5-3-2024", "2024-03-05", "2024-05-03"],
    ["5/3/24", "2024-03-05", "2024-05-03"],
    ["5/3/99", "1999-03-05", "1999-05-03"],
    ["3/5/2024 10:00", "2024-05-03", "2024-03-05"],
    ["3/5/2024 3:45 PM", "2024-05-03", "2024-03-05"],
    ["3/5/2024 12:00 AM", "2024-05-03", "2024-03-05"],
    ["3/5/2024 3:45pm", "2024-05-03", "2024-03-05"],
    ["05/03/2024 10:15:30", "2024-03-05", "2024-05-03"],
    ["3/5/24 14:30", "2024-05-03", "2024-03-05"],
  ])("%s is %s day first (the default) and %s month first", (input, dayFirst, monthFirst) => {
    expect(toIsoDateString(input)).toBe(dayFirst);
    expect(toIsoDateString(input, "dmy")).toBe(dayFirst);
    expect(toIsoDateString(input, "mdy")).toBe(monthFirst);
  });

  it.each(["25/03/2024", "03/25/2024", "05.03.2024", "2024-03-05", "5 Mar 2024", "03/2024"])("%s ignores the order", input => {
    expect(toIsoDateString(input, "mdy")).toBe(toIsoDateString(input, "dmy"));
    expect(toIsoDateString(input)).not.toBeNull();
  });
});

describe("dateOrderEvidence", () => {
  it.each([
    ["13/04/2025", "dmy"], ["04/13/2025", "mdy"], ["05/04/2025", "either"], ["5/4/25 14:30", "either"], [" 13-04-2025 ", "dmy"],
    ["05/05/2025", null], ["13.04.2025", null], ["31/02/2025", null], ["2025-04-13", null], ["13 Apr 2025", null], ["04/2025", null], ["C-0136", null], ["", null],
  ])("%j gives %j", (input, expected) => expect(dateOrderEvidence(input)).toBe(expected));
});

describe("toIsoDateString rejects everything else", () => {
  it.each([
    "", "   ", "C-0136", "C-0013", "C-2038", "Product 12", "Order-2024", "A1", "Q3", "Q3 2024",
    "12", "1.5", "2024", "45000", "20240305", "-1",
    "2024-03-05foo", "foo 2024-03-05", "2024-03-05T10:00:00 UTC", "2024-03-05T25:00:00Z",
    "2023-02-29", "2024-13-01", "2024-00-10", "31 Apr 2024", "32/01/2024",
    "1850-01-01", "0136-01-01", "2200-01-01", "1/1/2101",
    "5 Foo 2024", "Foo 5, 2024", "Marching 5, 2024", "12-34-56", "1-2-24",
    "INV-2024-03-05", "SKU 12/03/2024 A",
    "A-2024", "2024-Q1", "Invoice 2024-03", "REF-03/2024", "Q1 2024", "Mar 12", "May 12", "Product 2024", "March", "hello world",
    "2024-13", "13/2024", "00/2024", "Foo-24", "1850-03", "03/2200", "Mar-2200",
    "3/5/2024 13:00 PM", "3/5/2024 0:30 AM", "3/5/2024 24:00", "3/5/2024 10:60", "3/5/2024 10:00 XM", "3/5/2024 10:00 UTC",
    "5 Mar 2024 25:00", "Mar 5, 2024 14:30 PM", "12-34-56 10:00", "1-2-24 10:00", "C-0136 10:00",
  ])("rejects %j", input => {
    expect(isStrictDate(input)).toBe(false);
    expect(toIsoDateString(input)).toBeNull();
  });
});

describe("time suffix", () => {
  it("never changes the calendar day", () => {
    expect(parseStrictDate("3/5/2024 11:59 PM")).toEqual({ year: 2024, month: 5, day: 3 });
    expect(parseStrictDate("3/5/2024 12:00 AM")).toEqual({ year: 2024, month: 5, day: 3 });
  });
});

describe("calendar helpers", () => {
  it("returns components without timezone shifts", () => {
    expect(parseStrictDate("2024-01-01")).toEqual({ year: 2024, month: 1, day: 1 });
  });

  it("computes day of week from the calendar date", () => {
    expect(dayOfWeek({ year: 2024, month: 3, day: 5 })).toBe(2); // Tuesday
  });
});

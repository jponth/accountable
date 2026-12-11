import { describe, expect, it } from "vitest";
import {
  date,
  dateTime,
  longDate,
  money,
  moneyShort,
  percent,
  relativeDue,
  share,
  shortDate,
  activityWhen,
} from "./format";

describe("money", () => {
  it("shows whole dollars with the currency", () => {
    expect(money(12500)).toBe("$12,500");
    expect(money(0)).toBe("$0");
    expect(money(1275.5)).toBe("$1,276");
  });
});

describe("moneyShort", () => {
  it("abbreviates for axes and tiles", () => {
    expect(moneyShort(999)).toBe("$999");
    expect(moneyShort(85000)).toBe("$85K");
    expect(moneyShort(151000)).toBe("$151K");
    expect(moneyShort(1200000)).toBe("$1.2M");
    expect(moneyShort(0)).toBe("$0");
  });
});

describe("percent and share", () => {
  it("formats whole percents and fractions", () => {
    expect(percent(25)).toBe("25%");
    expect(share(0.8)).toBe("80%");
    expect(share(0.666)).toBe("67%");
  });
});

describe("dates", () => {
  it("reads ISO dates as local calendar dates", () => {
    expect(date("2026-03-01")).toBe("Mar 1, 2026");
    expect(shortDate("2026-11-28")).toBe("Nov 28");
    expect(longDate("2026-12-09")).toBe("Wednesday, December 9");
    expect(date(null)).toBe("");
  });

  it("formats date and time", () => {
    expect(dateTime("2026-03-15T09:05:00")).toBe("Mar 15, 2026, 09:05");
  });

  it("says Today and Yesterday for recent activity", () => {
    expect(activityWhen("2026-03-15T10:42:00", "2026-03-15")).toBe("Today, 10:42");
    expect(activityWhen("2026-03-14T16:20:00", "2026-03-15")).toBe("Yesterday, 16:20");
    expect(activityWhen("2026-03-07T14:30:00", "2026-03-15")).toBe("Mar 7, 14:30");
  });
});

describe("relativeDue", () => {
  it("reads overdue, today, tomorrow and in N days", () => {
    expect(relativeDue(5, true)).toBe("5 days overdue");
    expect(relativeDue(1, true)).toBe("1 day overdue");
    expect(relativeDue(0, false)).toBe("today");
    expect(relativeDue(1, false)).toBe("tomorrow");
    expect(relativeDue(2, false)).toBe("in 2 days");
  });
});

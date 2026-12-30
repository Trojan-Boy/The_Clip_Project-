import { describe, expect, it } from "vitest";
import { canQueuePersonalOperatorRecord, resolvePersonalOperatorCompany } from "./personal-operator-readiness";

describe("personal operator readiness", () => {
  it("uses the current company instead of silently targeting the first company", () => {
    const companies = [{ id: "other" }, { id: "selected" }];
    expect(resolvePersonalOperatorCompany(companies, "", "selected")).toBe("selected");
    expect(resolvePersonalOperatorCompany(companies, "other", "selected")).toBe("other");
    expect(resolvePersonalOperatorCompany(companies, "", "missing")).toBe("");
    expect(resolvePersonalOperatorCompany(companies, "missing", "selected")).toBe("");
  });
  it("fails closed when storage, selection, profile or read permission is unavailable", () => {
    const valid = { enabled: true, companyId: "selected", readAllowed: true, prompt: "fixture", storageAvailable: true };
    expect(canQueuePersonalOperatorRecord(valid)).toBe(true);
    expect(canQueuePersonalOperatorRecord({ ...valid, enabled: false })).toBe(false);
    expect(canQueuePersonalOperatorRecord({ ...valid, companyId: "" })).toBe(false);
    expect(canQueuePersonalOperatorRecord({ ...valid, readAllowed: false })).toBe(false);
    expect(canQueuePersonalOperatorRecord({ ...valid, storageAvailable: false })).toBe(false);
    expect(canQueuePersonalOperatorRecord({ ...valid, prompt: " " })).toBe(false);
  });
});

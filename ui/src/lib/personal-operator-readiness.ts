export function resolvePersonalOperatorCompany(
  companies: readonly { id: string }[] | undefined,
  explicitCompanyId: string,
  selectedCompanyId: string | null | undefined,
) {
  const requested = explicitCompanyId || selectedCompanyId || "";
  return companies?.some((company) => company.id === requested) ? requested : "";
}

export function canQueuePersonalOperatorRecord(input: {
  enabled: boolean;
  companyId: string;
  readAllowed: boolean;
  prompt: string;
  storageAvailable: boolean;
}) {
  return input.enabled && Boolean(input.companyId) && input.readAllowed
    && Boolean(input.prompt.trim()) && input.storageAvailable;
}

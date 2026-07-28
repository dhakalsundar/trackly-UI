import { Service } from '../models';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Searchable catalog list for the service picker. */
export async function listServices(search?: string, limit = 50) {
  const filter: Record<string, unknown> = { isActive: true };
  if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };
  return Service.find(filter).sort({ usageCount: -1, name: 1 }).limit(limit);
}

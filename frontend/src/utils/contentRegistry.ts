import type { ContentData, ContentDefinition, ContentValidation } from '../types/content';

export function searchContentTypes(registry: ContentDefinition[], query = '', category?: string) {
  const needle = query.trim().toLocaleLowerCase();
  return registry.filter(type => (!category || type.category === category) &&
    [type.id, type.label, ...type.aliases].some(value => value.toLocaleLowerCase().includes(needle)));
}
export function contentDefaults(type: ContentDefinition): ContentData {
  return Object.fromEntries(type.fields.map(field => [field.id, field.default]));
}
/** Immediate feedback; the server builder remains authoritative for cross-field/spec checks. */
export function validateContentFields(type: ContentDefinition, data: ContentData, dynamic = false): ContentValidation {
  const errors: Record<string, string> = {};
  if (dynamic && !type.dynamic) errors.content_type = 'This content type does not support dynamic redirects.';
  for (const field of type.fields) {
    const value = data[field.id] ?? field.default;
    const text = field.id === "handle" ? String(value).replace(/^@/, "") : String(value);
    if (field.required && !text.trim()) errors[field.id] = 'This field is required.';
    else if (text && field.pattern && !new RegExp(`^(?:${field.pattern})$`).test(text)) errors[field.id] = 'Invalid format.';
    else if (text && field.options.length && !field.options.includes(text)) errors[field.id] = 'Select a supported option.';
    if (field.kind === 'boolean' && typeof value !== 'boolean') errors[field.id] = 'Expected true or false.';
  }
  return { valid: !Object.keys(errors).length, field_errors: errors, payload: null };
}

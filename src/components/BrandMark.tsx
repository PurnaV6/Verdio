/** The Verd.io logo: a V whose right arm climbs to a copper dot. Decorative, because the name sits beside it.
    Keep the shapes identical to public/favicon.svg. */
export function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="13" fill="#1D1D1F" />
      <rect x=".75" y=".75" width="46.5" height="46.5" rx="12.25" fill="none" stroke="#FFFFFF" strokeOpacity=".18" strokeWidth="1.5" />
      <path d="M11.5 17 21.5 35 33 17.5" fill="none" stroke="#FFFFFF" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="37.2" cy="11.6" r="4.4" fill="#D98B5F" />
    </svg>
  );
}

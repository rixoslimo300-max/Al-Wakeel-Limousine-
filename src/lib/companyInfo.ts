/**
 * The office details a customer sees in more than one place. Kept together so
 * the form, the footer and the WhatsApp message never drift apart.
 */
export const COMPANY_NAME_AR = 'الوكيل لخدمات الليموزين';
export const COMPANY_ADDRESS_STREET_AR = 'أبراج قمراية – رشدي – طريق الجيش';
export const COMPANY_CITY_AR = 'الإسكندرية';
export const COMPANY_ADDRESS_AR = `${COMPANY_ADDRESS_STREET_AR} – ${COMPANY_CITY_AR}`;
export const COMPANY_SINCE_AR = 'منذ 2014';

/**
 * The brand as it appears in titles, structured data and share cards. One
 * spelling, so the site never shows two versions of its own name.
 */
export const COMPANY_NAME_EN = 'Al Wakeel Limousine';
export const COMPANY_SEO = {
  nameAr: COMPANY_NAME_AR,
  nameEn: COMPANY_NAME_EN,
  /** "Al Wakeel Limousine | الوكيل لخدمات الليموزين" */
  fullName: `${COMPANY_NAME_EN} | ${COMPANY_NAME_AR}`,
  /** Suffix used by every page title that ends with the brand. */
  titleSuffix: COMPANY_NAME_EN,
} as const;

/** Verified public company profiles and role-based contact addresses. */
export const COMPANY_LINKEDIN_URL = 'https://www.linkedin.com/company/al-wakeel-limousine/';
export const COMPANY_LEGAL_NAME_AR = 'شركة الوكيل لخدمات الليموزين والنقل السياحى';
export const COMPANY_EMAILS = {
  general: 'info@alwakeel-limousine.com',
  booking: 'booking@alwakeel-limousine.com',
  customerCare: 'customer-care@alwakeel-limousine.com',
  reservations: 'reservations@alwakeel-limousine.com',
} as const;

/** Historical office location, retained only to help customers identify the same business. */
export const COMPANY_PREVIOUS_ADDRESS_AR = '29 شارع الإقبال – برج طه';
export const COMPANY_ADDRESS_HISTORY_NOTICE_AR = 'كان مكتب الشركة سابقًا في 29 شارع الإقبال – برج طه بالإسكندرية. وهو نفس نشاط شركة الوكيل لخدمات الليموزين والنقل السياحي، وقد انتقل المكتب إلى عنوانه الحالي في أبراج قمراية – رشدي – طريق الجيش.';

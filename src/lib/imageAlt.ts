export function buildFleetImageAlt(nameAr: string, colorConfirmed: boolean, colorLabelAr: string): string {
  const color = colorConfirmed ? ` باللون ${colorLabelAr}` : '';
  return `${nameAr}${color} ضمن أسطول الوكيل لخدمات الليموزين`;
}

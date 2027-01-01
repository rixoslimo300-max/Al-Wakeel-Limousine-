import {
  DESTINATION_PAGES,
  type DestinationPageSlug,
  approvedFareForRoute,
} from './destinationPages';
import { buildFaqPageNode, buildHomeSchemaGraph } from './seoCatalog';

export function buildDestinationSchemaGraph(
  slug: DestinationPageSlug,
  siteOrigin: string,
): Record<string, unknown> {
  const entry = DESTINATION_PAGES[slug];
  const pageUrl = `${siteOrigin}/destinations/${slug}/`;
  const homeSchema = buildHomeSchemaGraph(siteOrigin);
  const homeGraph = Array.isArray(homeSchema['@graph'])
    ? homeSchema['@graph'] as Array<Record<string, unknown>>
    : [];
  const approved = approvedFareForRoute(entry.routeId);
  const offers = approved
    ? [
        ...(approved.sedanPrice !== null ? [{ '@type': 'Offer', name: 'سيدان مريحة', price: approved.sedanPrice, priceCurrency: 'EGP', url: pageUrl }] : []),
        ...(approved.suvPrice !== null ? [{ '@type': 'Offer', name: 'بريميوم', price: approved.suvPrice, priceCurrency: 'EGP', url: pageUrl }] : []),
      ]
    : [];
  const faqNode = buildFaqPageNode(pageUrl, entry.faqs);
  const airportBySlug: Partial<Record<DestinationPageSlug, Record<string, unknown>>> = {
    'alexandria-borg-el-arab-airport': {
      '@type': 'Airport', '@id': `${pageUrl}#airport`,
      name: 'مطار الإسكندرية الدولي',
      alternateName: ['مطار برج العرب الدولي', 'Borg El Arab Airport'],
      iataCode: 'ALY', icaoCode: 'HEAX',
      sameAs: [
        'https://www.civilaviation.gov.eg/Airport/getAirport/8',
        'https://www.iata.org/en/publications/directories/code-search/?airport.search=ALY',
      ],
      ...(entry.gallery?.length ? { image: entry.gallery.map((photo) => photo.src) } : {}),
    },
    'alexandria-cairo-airport': {
      '@type': 'Airport', '@id': `${pageUrl}#airport`,
      name: 'مطار القاهرة الدولي', alternateName: 'Cairo International Airport',
      iataCode: 'CAI',
    },
    'alexandria-sphinx-airport': {
      '@type': 'Airport', '@id': `${pageUrl}#airport`,
      name: 'مطار سفنكس الدولي', alternateName: 'Sphinx International Airport',
      iataCode: 'SPX',
    },
    'alexandria-alamein-airport': {
      '@type': 'Airport', '@id': `${pageUrl}#airport`,
      name: 'مطار العلمين الدولي',
      alternateName: ['مطار الضبعة', 'Al Alamein International Airport', 'El Dabaa Airport'],
      iataCode: 'DBB',
    },
  };
  const placeEntity = airportBySlug[slug] || (slug === 'alexandria-north-coast-marina'
    ? {
        '@type': 'TouristDestination', '@id': `${pageUrl}#destination`,
        name: 'مارينا العلمين', alternateName: 'مارينا الساحل الشمالي',
        description: entry.description, url: pageUrl,
      }
    : null);
  const placeId = placeEntity ? String(placeEntity['@id']) : null;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      ...homeGraph.filter((node) => node['@type'] !== 'WebPage'),
      ...(placeEntity ? [placeEntity] : []),
      ...(entry.gallery || []).map((photo, index) => ({
        '@type': 'ImageObject',
        '@id': `${pageUrl}#image-${index + 1}`,
        contentUrl: photo.src,
        caption: photo.caption,
        representativeOfPage: index === 0,
      })),
      {
        '@type': 'Service', '@id': `${pageUrl}#service`,
        name: entry.h1, serviceType: 'Private chauffeur transfer',
        description: entry.description, url: pageUrl,
        provider: { '@id': `${siteOrigin}/#organization` },
        areaServed: placeId ? { '@id': placeId } : entry.h1,
        ...(offers.length ? { offers } : {}),
      },
      {
        '@type': 'WebPage', '@id': `${pageUrl}#webpage`,
        url: pageUrl, name: entry.title, description: entry.description,
        ...(entry.dateModified ? { dateModified: entry.dateModified } : {}),
        inLanguage: 'ar-EG', isPartOf: { '@id': `${siteOrigin}/#website` },
        about: placeId ? { '@id': placeId } : { '@id': `${siteOrigin}/#organization` },
        ...(entry.gallery?.length ? { primaryImageOfPage: { '@id': `${pageUrl}#image-1` } } : {}),
        mainEntity: slug === 'alexandria-borg-el-arab-airport' && placeId
          ? { '@id': placeId }
          : { '@id': `${pageUrl}#service` },
        breadcrumb: { '@id': `${pageUrl}#breadcrumb` },
        ...(faqNode ? { hasPart: { '@id': `${pageUrl}#faq` } } : {}),
      },
      {
        '@type': 'BreadcrumbList', '@id': `${pageUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${siteOrigin}/` },
          { '@type': 'ListItem', position: 2, name: 'الوجهات', item: `${siteOrigin}/destinations/` },
          { '@type': 'ListItem', position: 3, name: entry.h1, item: pageUrl },
        ],
      },
      ...(faqNode ? [faqNode] : []),
    ],
  };
}

export interface SchemaPostInput {
  title: string;
  description: string;
  publishDate: Date;
  updatedDate?: Date;
  image?: string;
  category: string;
  tags: string[];
  author: string;
  faqs: { question: string; answer: string }[];
}

export interface SchemaGraphInput {
  site: string;
  canonicalUrl: string;
  post?: SchemaPostInput;
  breadcrumbs?: { name: string; url: string }[];
}

export function buildSchemaGraph(input: SchemaGraphInput): object[] {
  const site = input.site.replace(/\/$/, '');
  const orgId = `${site}/#organization`;
  const websiteId = `${site}/#website`;

  const graph: object[] = [
    {
      '@type': 'Organization',
      '@id': orgId,
      name: 'Jaxiq New Zealand',
      url: `${site}/`,
      logo: `${site}/logo.png`,
      inLanguage: 'en-NZ',
    },
    {
      '@type': 'WebSite',
      '@id': websiteId,
      name: 'Jaxiq New Zealand',
      url: `${site}/`,
      inLanguage: 'en-NZ',
      publisher: { '@id': orgId },
    },
  ];

  const post = input.post;
  if (post) {
    const published = post.publishDate.toISOString();
    const modified = (post.updatedDate ?? post.publishDate).toISOString();
    graph.push({
      '@type': 'Article',
      '@id': `${input.canonicalUrl}#article`,
      headline: post.title,
      description: post.description,
      image: post.image ?? `${site}/og-default.jpg`,
      datePublished: published,
      dateModified: modified,
      author: { '@type': 'Organization', '@id': orgId, name: post.author },
      publisher: { '@id': orgId },
      mainEntityOfPage: { '@type': 'WebPage', '@id': input.canonicalUrl },
      articleSection: post.category,
      keywords: post.tags.join(', '),
      inLanguage: 'en-NZ',
    });

    if (post.faqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        '@id': `${input.canonicalUrl}#faq`,
        mainEntity: post.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer },
        })),
      });
    }
  }

  if (input.breadcrumbs && input.breadcrumbs.length > 0) {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${input.canonicalUrl}#breadcrumb`,
      itemListElement: input.breadcrumbs.map((crumb, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: crumb.name,
        item: crumb.url,
      })),
    });
  }

  return graph;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');
}

function normalize(text: string): string {
  return decodeEntities(text).replace(/\s+/g, ' ').trim();
}

export function faqMatchesVisible(
  faqs: { question: string; answer: string }[],
  visibleHtml: string,
): boolean {
  const visible = normalize(visibleHtml.replace(/<script[\s\S]*?<\/script>/gi, ' '));
  return faqs.every(
    (faq) => visible.includes(normalize(faq.question)) && visible.includes(normalize(faq.answer)),
  );
}

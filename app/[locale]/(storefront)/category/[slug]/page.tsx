import { setRequestLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { db } from '@/lib/db';
import Image from '@/components/ui/image';
import Link from 'next/link';
import { BLUR_PLACEHOLDER } from '@/lib/blur-placeholder';
import { EmptyState } from '@/components/storefront/EmptyState';
import { MarkdownContent } from '@/components/ui/MarkdownContent';
import { HeroCarousel } from '@/components/storefront/HeroCarousel';
import { WhatsAppContextSetter } from '@/lib/whatsapp-context';
import type { Metadata } from 'next';

type Props = { params: Promise<{ locale: string; slug: string }> };

const getCategoryWithProducts = cache(async (slug: string) => {
  return db.query.categories.findFirst({
    where: (c, { eq }) => eq(c.slug, slug),
    with: {
      products: {
        where: (p, { eq }) => eq(p.status, 'published'),
      }
    }
  });
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const category = await getCategoryWithProducts(slug);
  if (!category || category.status !== 'published') return { title: 'Not Found' };

  const title = (locale === 'bn' && category.seo_title_bn ? category.seo_title_bn : category.seo_title_en) ||
                (locale === 'bn' && category.name_bn ? category.name_bn : category.name_en);
  const t = await getTranslations({ locale, namespace: 'meta' });
  const description = (locale === 'bn' && category.seo_description_bn ? category.seo_description_bn : category.seo_description_en) ||
                      (locale === 'bn' && category.description_bn ? category.description_bn : category.description_en) ||
                      `${title} ${t('category_suffix')}`;
  const imgs = (category.carousel_images as string[] | null) ?? [];
  const ogImage = imgs[0] ?? undefined;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
    alternates: {
      canonical: `https://www.womaniyakolkata.in/${locale}/category/${slug}`,
      languages: {
        'en': `https://www.womaniyakolkata.in/en/category/${slug}`,
        'bn': `https://www.womaniyakolkata.in/bn/category/${slug}`,
        'x-default': `https://www.womaniyakolkata.in/en/category/${slug}`,
      },
    },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const category = await getCategoryWithProducts(slug);

  if (!category || category.status !== 'published') notFound();

  const name = locale === 'bn' ? category.name_bn || category.name_en : category.name_en;
  const allImages = (category.carousel_images as string[] | null) ?? [];
  const hasImages = allImages.length > 0;

  const heroOverlay = (
    <div className="absolute inset-0 bg-linear-to-t from-black/60 via-black/20 to-transparent flex items-end justify-center z-10 pb-12 md:pb-16">
      <h1 className="text-4xl md:text-6xl font-editorial text-white text-center px-4 drop-shadow-lg">
        {name}
      </h1>
    </div>
  );

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `https://womaniyakolkata.in/${locale}` },
      { '@type': 'ListItem', position: 2, name: 'Categories', item: `https://womaniyakolkata.in/${locale}/categories` },
      { '@type': 'ListItem', position: 3, name: category.name_en, item: `https://womaniyakolkata.in/${locale}/category/${slug}` },
    ],
  };

  const collectionLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: category.name_en,
    description: category.description_en ?? `${category.name_en} — by Womaniya`,
    url: `https://womaniyakolkata.in/${locale}/category/${slug}`,
    ...(allImages[0] ? { image: allImages[0] } : {}),
    numberOfItems: category.products.length,
  };

  return (
    <>
      <WhatsAppContextSetter context={{ type: 'category', name: category.name_en }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, '\\u003c') }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionLd).replace(/</g, '\\u003c') }} />
    <div className="min-h-screen bg-bengal-cream pt-24 pb-12">
      <div className="max-w-7xl mx-auto px-4">
        {hasImages && allImages.length > 1 ? (
          <div className="relative w-full h-72 md:h-112 rounded-2xl overflow-hidden mb-8">
            <HeroCarousel
              images={allImages}
              alt={name}
              className="h-full"
              overlay={heroOverlay}
            />
          </div>
        ) : hasImages ? (
          <div className="relative w-full h-64 md:h-96 rounded-2xl overflow-hidden mb-8">
            <Image src={allImages[0]} alt={name} fill className="object-cover" sizes="100vw" placeholder="blur" blurDataURL={BLUR_PLACEHOLDER} />
            {heroOverlay}
          </div>
        ) : (
          <h1 className="text-4xl md:text-6xl font-editorial text-bengal-kajal mb-8 text-center">
            {name}
          </h1>
        )}

        <div className="text-center max-w-2xl mx-auto mb-12">
          <MarkdownContent
            content={locale === 'bn' ? category.description_bn || category.description_en : category.description_en}
            className="text-bengal-kajal/70 [&_p]:text-bengal-kajal/70"
          />
        </div>

        {category.products.length === 0 ? (
          <div className="col-span-full">
            <EmptyState message={locale === 'bn' ? 'এই বিভাগে এখনো কোনো শাড়ি আসেনি।' : 'No products available in this category yet.'} />
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {category.products.map(p => (
              <Link prefetch={true} key={p.id} href={`/${locale}/shop/${p.slug}`} className="group">
                <div className="relative aspect-3/4 rounded-xl overflow-hidden bg-bengal-mati mb-3">
                  <Image src={p.image_url} alt={p.name_en} fill className="object-cover transition-transform duration-500 group-hover:scale-105" sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw" placeholder="blur" blurDataURL={BLUR_PLACEHOLDER} />
                </div>
                <h3 className="font-medium text-bengal-kajal">{locale === 'bn' ? p.name_bn || p.name_en : p.name_en}</h3>
                <p className="text-bengal-sindoor font-editorial">₹{p.price}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
    </>
  );
}
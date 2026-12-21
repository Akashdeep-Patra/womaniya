import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import Image from '@/components/ui/image';
import { WhatsAppContextSetter } from '@/lib/whatsapp-context';
import { MarkdownContent } from '@/components/ui/MarkdownContent';
import type { Metadata } from 'next';

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const campaign = await db.query.campaigns.findFirst({
    where: (c, { eq }) => eq(c.slug, slug),
  });
  if (!campaign || campaign.status === 'draft' || campaign.status === 'archived') return { title: 'Not Found' };

  const title = (locale === 'bn' && campaign.name_bn ? campaign.name_bn : campaign.name_en);
  const description = (locale === 'bn' && campaign.description_bn ? campaign.description_bn : campaign.description_en) ||
                      `${title} — Special Campaign by Womaniya`;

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
      canonical: `https://www.womaniyakolkata.in/${locale}/campaign/${slug}`,
      languages: {
        'en': `https://www.womaniyakolkata.in/en/campaign/${slug}`,
        'bn': `https://www.womaniyakolkata.in/bn/campaign/${slug}`,
        'x-default': `https://www.womaniyakolkata.in/en/campaign/${slug}`,
      },
    },
  };
}

export default async function CampaignPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const campaign = await db.query.campaigns.findFirst({
    where: (c, { eq }) => eq(c.slug, slug),
    with: {
      banners: true,
    }
  });

  if (!campaign || campaign.status === 'draft' || campaign.status === 'archived') notFound();

  return (
    <>
    <WhatsAppContextSetter context={{ type: 'campaign', name: campaign.name_en }} />
    <div className="min-h-screen bg-bengal-cream pt-24 pb-12">
      <div className="max-w-7xl mx-auto px-4">
        <h1 className="text-4xl md:text-6xl font-editorial text-bengal-kajal mb-4 text-center">
          {locale === 'bn' ? campaign.name_bn || campaign.name_en : campaign.name_en}
        </h1>
        
        <div className="text-center max-w-2xl mx-auto mb-12">
          <MarkdownContent
            content={locale === 'bn' ? campaign.description_bn || campaign.description_en : campaign.description_en}
            className="text-bengal-kajal/70 [&_p]:text-bengal-kajal/70"
          />
        </div>

        {campaign.banners && campaign.banners.length > 0 && (
          <div className="grid gap-8">
            {campaign.banners.map(b => (
              <div key={b.id} className="relative w-full aspect-21/9 md:aspect-3/1 rounded-2xl overflow-hidden shadow-lg">
                <Image src={((b.images as string[] | null) ?? [])[0] || b.image_url || ''} alt={b.title_en || 'Campaign Banner'} fill className="object-cover" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
    </>
  );
}
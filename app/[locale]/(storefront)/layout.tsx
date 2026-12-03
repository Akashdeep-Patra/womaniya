import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { BottomNav } from '@/components/layout/BottomNav';
import { CampaignToast } from '@/components/storefront/CampaignToast';
import { getPublishedCategories } from '@/actions/categories';
import { getSetting } from '@/actions/settings';
import { getAllPages } from '@/actions/pages';
import { getAllCampaigns } from '@/actions/campaigns';

export default async function StorefrontLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  let categories: any[] = [];
  let staticPages: any[] = [];
  let serializableCampaigns: any[] = [];
  let waNumber = '919143161829';

  try {
    const [fetchedCategories, fetchedPages, fetchedCampaigns, fetchedWaNumber] = await Promise.all([
      getPublishedCategories(),
      getAllPages('static'),
      getAllCampaigns(),
      getSetting('whatsapp_number', '919143161829'),
    ]);
    const liveCampaigns = fetchedCampaigns.filter(c => c.status === 'live' && (c.announcement_text_en || c.announcement_text_bn));
    categories = fetchedCategories;
    staticPages = fetchedPages.filter(p => p.status === 'published');
    waNumber = fetchedWaNumber;
    serializableCampaigns = liveCampaigns.map(c => ({
      slug: c.slug,
      announcement_text_en: c.announcement_text_en,
      announcement_text_bn: c.announcement_text_bn,
      cta_url: c.cta_url
    }));
  } catch {
    // DB not yet connected in dev
  }
  
  const { locale } = await params;
  const isBn = locale === 'bn';

  return (
    <>
      <Header />
      {children}
      <Footer />
      <BottomNav categories={categories} staticPages={staticPages} waNumber={waNumber} />
      {serializableCampaigns.length > 0 && (
        <CampaignToast 
          campaigns={serializableCampaigns}
          isBn={isBn}
          locale={locale}
        />
      )}
    </>
  );
}
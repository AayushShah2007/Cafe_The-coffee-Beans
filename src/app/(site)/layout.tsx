import {PublicNav} from '@/components/public/PublicNav';
import {PublicFooter} from '@/components/public/PublicFooter';
import {getPublicData} from '@/lib/data';

export default async function SiteLayout({children}: {children: React.ReactNode}) {
  const {settings} = await getPublicData();
  return (
    <>
      <PublicNav />
      <main id="main">{children}</main>
      <PublicFooter settings={settings} />
    </>
  );
}

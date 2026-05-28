export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;

  return (
    <main className="flex flex-1 items-center justify-center">
      <p className="font-sans">Jack&apos;s Compass — {locale}</p>
    </main>
  );
}

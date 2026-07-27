const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim();

export const dynamic = "force-dynamic";

export async function GET() {
  if (!adsenseClient || !/^ca-pub-\d+$/.test(adsenseClient)) {
    return new Response(null, {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  }

  const publisherId = adsenseClient.replace(/^ca-/, "");
  const body = `google.com, ${publisherId}, DIRECT, f08c47fec0942fa0\n`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}

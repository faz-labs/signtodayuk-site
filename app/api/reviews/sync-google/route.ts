import { NextRequest, NextResponse } from 'next/server';
import { createReview, getReviews } from '@/lib/db.server';
import { checkRateLimit, logAdminAudit, verifyAdminAuth } from '@/lib/adminAuth';
import { ReviewInput } from '@/lib/types';

export async function POST(req: NextRequest) {
  const auth = await verifyAdminAuth(req);
  if (!auth.authenticated) {
    return NextResponse.json(
      { success: false, error: auth.error || 'Unauthorized' },
      { status: 401 }
    );
  }

  const rateLimit = await checkRateLimit(req, { bucket: 'admin' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests. Please try again shortly.' },
      { status: 429 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const placeId = body.placeId || process.env.GOOGLE_PLACE_ID;
    const apiKey = body.apiKey || process.env.GOOGLE_PLACES_API_KEY;

    let importedReviews: ReviewInput[] = [];

    if (!placeId || !apiKey) {
      return NextResponse.json(
        {
          success: false,
          error:
            'GOOGLE_PLACE_ID and GOOGLE_PLACES_API_KEY are required to sync live reviews from Google Places.',
        },
        { status: 400 }
      );
    }

    if (placeId && apiKey) {
      const cleanPlaceId = placeId.trim().replace(/^places\//, '');
      const cleanKey = apiKey.trim();

      // 1. Google Places API (New) v1/v2 endpoint
      const newApiUrl = `https://places.googleapis.com/v1/places/${encodeURIComponent(
        cleanPlaceId
      )}?languageCode=en`;

      let fetchedFromNew = false;
      let newApiError: string | null = null;

      try {
        const res = await fetch(newApiUrl, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': cleanKey,
            'X-Goog-FieldMask': 'id,displayName,rating,userRatingCount,reviews',
          },
        });

        const data = await res.json();

        if (res.ok && Array.isArray(data.reviews)) {
          fetchedFromNew = true;
          const businessName = data.displayName?.text || 'Trade Client';

          importedReviews = data.reviews.map((r: any) => {
            const authorName = r.authorAttribution?.displayName || 'Verified Google Reviewer';
            const reviewText =
              r.text?.text || r.originalText?.text || 'Excellent print quality and turnaround.';
            const ratingVal = typeof r.rating === 'number' ? Math.round(r.rating) : 5;
            const relativeDate = r.relativePublishTimeDescription || 'Recently';
            const photoUrl = r.authorAttribution?.photoUri || undefined;

            return {
              author: authorName,
              company: businessName,
              location: 'United Kingdom',
              rating: Math.min(5, Math.max(1, ratingVal)),
              review: reviewText,
              product: 'Sign Today Trade Print',
              platform: 'google' as const,
              authorPhoto: photoUrl,
              date: relativeDate,
              isVerified: true,
              isFeatured: true,
            };
          });
        } else if (res.ok && (!data.reviews || data.reviews.length === 0)) {
          return NextResponse.json(
            {
              success: false,
              error: `Google Places API (New) found place "${data.displayName?.text || cleanPlaceId}", but it currently has no public reviews.`,
            },
            { status: 400 }
          );
        } else {
          newApiError =
            data.error?.message ||
            data.error?.status ||
            `Google Places API (New) returned HTTP ${res.status}`;
        }
      } catch (err: any) {
        newApiError = err.message || 'Network error contacting Google Places API (New)';
      }

      // If Places API (New) had an error, try legacy endpoint as fallback
      if (!fetchedFromNew) {
        try {
          const legacyUrl = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(
            cleanPlaceId
          )}&fields=name,rating,reviews,user_ratings_total&key=${encodeURIComponent(cleanKey)}`;

          const legacyRes = await fetch(legacyUrl);
          const legacyData = await legacyRes.json();

          if (legacyData.status === 'OK' && Array.isArray(legacyData.result?.reviews)) {
            const businessName = legacyData.result?.name || 'Trade Client';
            importedReviews = legacyData.result.reviews.map((r: any) => ({
              author: r.author_name || 'Verified Google Reviewer',
              company: businessName,
              location: 'United Kingdom',
              rating: Math.min(5, Math.max(1, Math.round(r.rating || 5))),
              review: r.text || 'Excellent print quality and turnaround.',
              product: 'Sign Today Trade Print',
              platform: 'google' as const,
              authorPhoto: r.profile_photo_url,
              date: r.relative_time_description || 'Recently',
              isVerified: true,
              isFeatured: true,
            }));
          } else {
            return NextResponse.json(
              {
                success: false,
                error:
                  newApiError ||
                  legacyData.error_message ||
                  `Google Places API returned status: ${legacyData.status}`,
              },
              { status: 400 }
            );
          }
        } catch {
          return NextResponse.json(
            { success: false, error: newApiError || 'Failed to connect to Google Places API' },
            { status: 400 }
          );
        }
      }
    } else {
      return NextResponse.json(
        {
          success: false,
          error: 'Google Place ID and API Key must be configured before syncing reviews.',
        },
        { status: 400 }
      );
    }

    const existingReviews = await getReviews();
    const existingTexts = new Set(existingReviews.map((r) => r.review.trim().toLowerCase()));

    const newToInsert = importedReviews.filter(
      (r) => !existingTexts.has(r.review.trim().toLowerCase())
    );

    const createdList = [];
    for (const rev of newToInsert) {
      const created = await createReview(rev);
      createdList.push(created);
    }

    await logAdminAudit({
      action: 'sync_google_reviews',
      identity: auth.identity,
      summary: `Synced ${createdList.length} Google review(s).`,
    });

    return NextResponse.json({
      success: true,
      message: `Successfully synced ${createdList.length} Google reviews!`,
      count: createdList.length,
      reviews: createdList,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to sync Google reviews' },
      { status: 500 }
    );
  }
}


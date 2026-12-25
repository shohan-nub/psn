import { asc, eq, inArray } from "drizzle-orm";
import { getDb, mediaAssets, mediaSlots } from "@/db";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import {
  apiJson,
  handleApiError,
  requireAuthorizedAdmin,
} from "@/server/http/api";

export async function GET(request: Request) {
  const auth = await requireAuthorizedAdmin(request, { checkOrigin: false });
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const sectionFilter = url.searchParams.get("section")?.trim().slice(0, 64) ?? "";

  try {
    const db = getDb();
    const [rows, config] = await Promise.all([
      db
        .select({
          slot: mediaSlots,
          asset: {
            id: mediaAssets.id,
            publicId: mediaAssets.publicId,
            kind: mediaAssets.kind,
            status: mediaAssets.status,
            originalFilename: mediaAssets.originalFilename,
            mimeType: mediaAssets.mimeType,
            extension: mediaAssets.extension,
            byteSize: mediaAssets.byteSize,
            processedByteSize: mediaAssets.processedByteSize,
            width: mediaAssets.width,
            height: mediaAssets.height,
            originalDurationSec: mediaAssets.originalDurationSec,
            processedDurationSec: mediaAssets.processedDurationSec,
            processedRelPath: mediaAssets.processedRelPath,
            posterRelPath: mediaAssets.posterRelPath,
          },
        })
        .from(mediaSlots)
        .leftJoin(mediaAssets, eq(mediaSlots.assetId, mediaAssets.id))
        .where(
          sectionFilter ? eq(mediaSlots.sectionKey, sectionFilter) : undefined,
        )
        .orderBy(asc(mediaSlots.sectionOrder), asc(mediaSlots.slotOrder)),
      getCmsRuntimeConfig(db),
    ]);

    const defaultAssetIds = Array.from(
      new Set(
        rows
          .map((r) => r.slot.defaultAssetId)
          .filter((id): id is number => id != null),
      ),
    );

    const defaultAssetMap = new Map<
      number,
      { id: number; originalFilename: string; kind: "image" | "video" }
    >();

    if (defaultAssetIds.length > 0) {
      const defRows = await db
        .select({
          id: mediaAssets.id,
          originalFilename: mediaAssets.originalFilename,
          kind: mediaAssets.kind,
        })
        .from(mediaAssets)
        .where(inArray(mediaAssets.id, defaultAssetIds));

      for (const item of defRows) {
        defaultAssetMap.set(item.id, item);
      }
    }

    type SafeAssignedAsset = {
      id: number;
      publicId: string;
      kind: "image" | "video";
      status: "uploaded" | "processing" | "ready" | "failed";
      originalFilename: string;
      mimeType: string;
      extension: string;
      byteSize: number;
      processedByteSize: number | null;
      width: number | null;
      height: number | null;
      originalDurationSec: number | null;
      processedDurationSec: number | null;
      hasProcessed: boolean;
      hasPoster: boolean;
    };

    const sectionMap = new Map<
      string,
      {
        sectionKey: string;
        sectionLabel: string;
        sectionOrder: number;
        totalSlots: number;
        configuredSlots: number;
        slots: Array<
          typeof mediaSlots.$inferSelect & {
            acceptedMediaTypes: ("image" | "video")[];
            asset: SafeAssignedAsset | null;
            defaultAsset: {
              id: number;
              originalFilename: string;
              kind: "image" | "video";
            } | null;
            isDefault: boolean;
          }
        >;
      }
    >();

    for (const row of rows) {
      const s = row.slot;
      let group = sectionMap.get(s.sectionKey);
      if (!group) {
        group = {
          sectionKey: s.sectionKey,
          sectionLabel: s.sectionLabel,
          sectionOrder: s.sectionOrder,
          totalSlots: 0,
          configuredSlots: 0,
          slots: [],
        };
        sectionMap.set(s.sectionKey, group);
      }

      let asset: SafeAssignedAsset | null = null;
      if (row.asset && row.asset.id != null) {
        asset = {
          id: row.asset.id,
          publicId: row.asset.publicId,
          kind: row.asset.kind,
          status: row.asset.status,
          originalFilename: row.asset.originalFilename,
          mimeType: row.asset.mimeType,
          extension: row.asset.extension,
          byteSize: row.asset.byteSize,
          processedByteSize: row.asset.processedByteSize,
          width: row.asset.width,
          height: row.asset.height,
          originalDurationSec: row.asset.originalDurationSec,
          processedDurationSec: row.asset.processedDurationSec,
          hasProcessed: Boolean(row.asset.processedRelPath),
          hasPoster: Boolean(row.asset.posterRelPath),
        };
      }

      const defaultAsset =
        s.defaultAssetId != null
          ? (defaultAssetMap.get(s.defaultAssetId) ?? null)
          : null;
      const isDefault = (s.assetId ?? null) === (s.defaultAssetId ?? null);

      const acceptedMediaTypes: ("image" | "video")[] =
        s.acceptedKind === "any" ? ["image", "video"] : [s.acceptedKind];

      group.totalSlots += 1;
      if (asset) group.configuredSlots += 1;
      group.slots.push({
        ...s,
        acceptedMediaTypes,
        asset,
        defaultAsset,
        isDefault,
      });
    }

    const sections = Array.from(sectionMap.values());
    const totalSlots = sections.reduce((sum, s) => sum + s.totalSlots, 0);
    const assignedSlots = sections.reduce(
      (sum, s) => sum + s.configuredSlots,
      0,
    );

    return apiJson({
      sections,
      summary: {
        totalSections: sections.length,
        totalSlots,
        assignedSlots,
        emptySlots: Math.max(0, totalSlots - assignedSlots),
      },
      config: {
        maxUploadMb: config.maxUploadMb,
        maxVideoClipSeconds: config.maxVideoClipSeconds,
      },
    });
  } catch (err) {
    return handleApiError(
      "api/admin/sections",
      err,
      "Failed to load website media sections.",
    );
  }
}

import { describe, it, expect } from 'vitest';
import { PROJECT_IMAGES } from '@/data/projectImages';
import { projects } from '@/data/projects';
import { listings } from '@/data/listings';
import { A } from '@/lib/assets';

const UPDATED_DUBAI_COUNTS: Record<string, number> = {
  '31-above-by-beyond': 5,
  'ahs-tower': 5,
  'azizi-venice': 5,
  'emaar-beachfront': 3,
  'mercedes-benz-places-binghatti': 6,
  'burj-capital': 6,
  'samana-business-hub': 5,
  'dubai-square': 5,
  'one-by-binghatti': 5,
  'palm-jebel-ali': 5,
  'shahrukhz-by-danube-commercial': 5,
  'sobha-hartland-ii': 5,
};

describe('Dubai Zip Image Replacement', () => {
  it('updates every matched Dubai project and property gallery with the exact new JPEG assets', () => {
    for (const [id, count] of Object.entries(UPDATED_DUBAI_COUNTS)) {
      const imgs = PROJECT_IMAGES[id];
      expect(imgs, `Missing PROJECT_IMAGES for ${id}`).toBeDefined();
      expect(imgs.length).toBe(count);

      const expected = Array.from({ length: count }, (_, i) => `${id}-${i + 1}.jpeg`);
      expect(imgs).toEqual(expected);

      const project = projects.find((p) => p.id === id);
      expect(project?.market).toBe('Dubai');
      expect(project?.img).toBe(expected[0]);
      expect(project?.gallery).toEqual(expected);

      const listing = listings.find((l) => l.id === id);
      expect(listing?.market).toBe('Dubai');
      expect(listing?.img).toBe(expected[0]);
      expect(listing?.gallery).toEqual(expected);

      for (const file of expected) {
        expect(A(file), `Asset A(${file}) should resolve`).toBeTruthy();
      }
    }
  });

  it('keeps every project and listing gallery free of cross-property leakage and unresolved assets', () => {
    for (const p of projects) {
      expect(A(p.img), `Unresolved project img ${p.img} for ${p.id}`).toBeTruthy();
      for (const img of p.gallery) {
        expect(A(img), `Unresolved gallery img ${img} for ${p.id}`).toBeTruthy();
      }
    }
    for (const l of listings) {
      expect(A(l.img), `Unresolved listing img ${l.img} for ${l.id}`).toBeTruthy();
      for (const img of l.gallery) {
        expect(A(img), `Unresolved gallery img ${img} for ${l.id}`).toBeTruthy();
      }
    }

    const updatedGalleryImages = new Set(
      Object.keys(UPDATED_DUBAI_COUNTS).flatMap((id) => PROJECT_IMAGES[id]),
    );
    expect(updatedGalleryImages.size).toBe(60);

    for (const p of projects) {
      if (UPDATED_DUBAI_COUNTS[p.id]) continue;
      for (const img of [p.img, ...p.gallery]) {
        expect(updatedGalleryImages.has(img), `${p.id} reused updated image ${img}`).toBe(false);
      }
    }
  });
});

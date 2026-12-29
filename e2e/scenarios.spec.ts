import { test, expect } from '@playwright/test';

test.describe('Test fonctionnel et ergonomique', () => {
  test("Page d'accueil - Scénario complet et Régression visuelle", async ({ page }) => {
    // Naviguer sur la page d'accueil
    await page.goto('/');

    // Vérifier que le titre de la page est correct (fonctionnel)
    await expect(page).toHaveTitle(/LaboGraphie/i);

    // Attendre que les éléments principaux chargent
    await page.waitForSelector('main');

    // Test ergonomique : Capture d'écran pour la régression visuelle
    // La première exécution créera la baseline, les suivantes vérifieront l'écart graphique.
    await expect(page).toHaveScreenshot('homepage-baseline.png', {
      fullPage: true,
      maxDiffPixels: 100, // Tolérance pour les animations
    });

    // Test fonctionnel : Scénario utilisateur
    // 1. L'utilisateur scrolle et clique sur un lien de navigation
    await page.click('text=Services');
    await expect(page).toHaveURL(/.*\/services/);

    // 2. Vérification visuelle de la page Services
    await expect(page).toHaveScreenshot('services-baseline.png', {
      fullPage: true,
    });
  });

  test('Vérification de la page de contact', async ({ page }) => {
    await page.goto('/contact');
    await expect(page.locator('form')).toBeVisible();

    // Régression visuelle de la page contact
    await expect(page).toHaveScreenshot('contact-baseline.png');
  });
});

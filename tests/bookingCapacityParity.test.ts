import test from 'node:test';
import assert from 'node:assert/strict';
import { allocateVehicleForTrip, SERVICE_CATEGORIES } from '../src/lib/bookingEngine';

// The booking form offers a service category and the booking worker accepts or
// refuses it. Both read their own copy of the approved capacity matrix, so these
// tests hold the two copies together: a combination the form offers must never be
// refused by the server, which is what stopped a 3-passenger / 4-bag booking.

const CATEGORY_KEYS = Object.keys(SERVICE_CATEGORIES) as Array<
  keyof typeof SERVICE_CATEGORIES
>;

type ServerAllocation = {
  allowedCategories: string[];
  effectiveCategory: string;
  matchedRuleNumber: number;
  exceedsStandardVehicles: boolean;
  selectedCategoryEligible: boolean;
};

test('the form and the booking server agree on every passenger and bag combination', async () => {
  const server = await import('../workers/booking-reminders/booking-pricing.js');
  // The worker is plain JavaScript, so its third parameter is inferred from its
  // `= null` default. Type it here instead of loosening the worker's signature.
  const allocateServerVehicle = server.allocateServerVehicle as unknown as (
    passengersCount: number,
    luggageCount: number,
    preferredCategory?: string | null
  ) => ServerAllocation;
  for (let pax = 1; pax <= 12; pax += 1) {
    for (let bags = 0; bags <= 12; bags += 1) {
      const client = allocateVehicleForTrip({ passengersCount: pax, luggageCount: bags });
      const worker = allocateServerVehicle(pax, bags);
      const where = `${pax} passengers / ${bags} bags`;
      assert.deepEqual(worker.allowedCategories, client.allowedCategories, `allowed categories for ${where}`);
      assert.equal(worker.effectiveCategory, client.effectiveCategory, `default category for ${where}`);
      assert.equal(worker.matchedRuleNumber, client.matchedRuleNumber, `rule number for ${where}`);
      assert.equal(worker.exceedsStandardVehicles, client.exceedsStandardVehicles, `capacity overflow for ${where}`);
      for (const category of CATEGORY_KEYS) {
        const clientPick = allocateVehicleForTrip({
          passengersCount: pax,
          luggageCount: bags,
          preferredCategory: category,
        });
        const workerPick = allocateServerVehicle(pax, bags, category);
        assert.deepEqual(
          workerPick.allowedCategories,
          clientPick.allowedCategories,
          `allowed categories for ${where} asking for ${category}`
        );
        assert.equal(
          workerPick.selectedCategoryEligible,
          clientPick.selectedCategoryEligible,
          `${category} eligibility for ${where}`
        );
        assert.equal(
          workerPick.effectiveCategory,
          clientPick.effectiveCategory,
          `${category} effective category for ${where}`
        );
      }
    }
  }
});

test('the reported booking passes the server: 3 passengers, 4 bags, mini van', async () => {
  const { calculateServerTransferPricing } = await import(
    '../workers/booking-reminders/booking-pricing.js'
  );
  const pricing = calculateServerTransferPricing(
    {
      pickupLocation: 'شارع منير السيد الفار - الإسكندرية',
      dropoffLocation: 'مطار برج العرب الدولي',
      passengersCount: 3,
      luggageCount: 4,
      serviceCategory: 'mini_van',
      hasReturnTrip: false,
    },
    []
  );
  assert.equal(pricing.serviceCategory, 'mini_van');
  // A street pickup only prices once the place search resolves it to Alexandria,
  // so this call is quoted after review, exactly as the customer saw.
  assert.equal(pricing.totalPriceEgp, null);
  assert.equal(pricing.outboundPricingType, 'quote_required');

  // The same trip with the resolved Alexandria endpoint keeps the mini van and
  // reports the missing published fare instead of refusing the category.
  const resolved = calculateServerTransferPricing(
    {
      pickupLocation: 'الإسكندرية',
      dropoffLocation: 'مطار برج العرب الدولي',
      passengersCount: 3,
      luggageCount: 4,
      serviceCategory: 'mini_van',
      hasReturnTrip: false,
    },
    []
  );
  assert.equal(resolved.serviceCategory, 'mini_van');
  assert.equal(resolved.outboundQuoteReason, 'minivan_unconfigured');
  assert.equal(resolved.totalPriceEgp, null);
});

test('the server still refuses a category that cannot carry the trip', async () => {
  const { calculateServerTransferPricing } = await import(
    '../workers/booking-reminders/booking-pricing.js'
  );
  const base = {
    pickupLocation: 'الإسكندرية',
    dropoffLocation: 'مطار برج العرب الدولي',
    hasReturnTrip: false,
  };
  // A premium SUV carries at most 4 passengers with 3 bags.
  assert.throws(
    () => calculateServerTransferPricing({ ...base, passengersCount: 4, luggageCount: 4, serviceCategory: 'suv_premium' }, []),
    /فئة الخدمة لا تتوافق/
  );
  // The mini van carries at most 4 passengers.
  assert.throws(
    () => calculateServerTransferPricing({ ...base, passengersCount: 5, luggageCount: 2, serviceCategory: 'mini_van' }, []),
    /فئة الخدمة لا تتوافق/
  );
  // The comfort sedan carries at most 3 bags.
  assert.throws(
    () => calculateServerTransferPricing({ ...base, passengersCount: 2, luggageCount: 4, serviceCategory: 'sedan_comfort' }, []),
    /فئة الخدمة لا تتوافق/
  );
});

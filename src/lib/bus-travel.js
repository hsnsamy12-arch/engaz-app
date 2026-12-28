import { requireSupabase } from "./supabase";

const DEPARTURE_CITIES = new Set(["الدامر", "عطبرة"]);

export async function listApprovedBusTrips(filters = {}) {
  const client = requireSupabase();
  let query = client
    .from("engaz_bus_trips")
    .select("id, company_name, departure_city, destination_city, travel_date, departure_time, ticket_price, currency, office_phone, advertised_seats")
    .eq("status", "approved")
    .order("travel_date", { ascending: true, nullsFirst: false });
  if (filters.departure) query = query.eq("departure_city", filters.departure);
  if (filters.destination) query = query.eq("destination_city", filters.destination);
  if (filters.travelDate) query = query.eq("travel_date", filters.travelDate);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function submitBusTrip(trip) {
  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("سجّل الدخول أولاً لإضافة رحلة للمراجعة.");

  const departure = String(trip.departure || "").trim();
  const destination = String(trip.destination || "").trim();
  const company = String(trip.company || "").trim();
  if (!DEPARTURE_CITIES.has(departure)) throw new Error("مدينة الانطلاق يجب أن تكون الدامر أو عطبرة.");
  if (!company || destination.length < 2) throw new Error("أدخل اسم الشركة والوجهة.");
  const price = trip.price === "" || trip.price == null ? null : Number(trip.price);
  const seats = trip.seats === "" || trip.seats == null ? null : Number(trip.seats);
  if (price !== null && (!Number.isFinite(price) || price < 0)) throw new Error("سعر التذكرة غير صحيح.");
  if (seats !== null && (!Number.isInteger(seats) || seats < 0)) throw new Error("عدد المقاعد غير صحيح.");

  const { data, error } = await client
    .from("engaz_bus_trips")
    .insert({
      company_name: company,
      departure_city: departure,
      destination_city: destination,
      travel_date: trip.travelDate || null,
      departure_time: trip.departureTime || null,
      ticket_price: price,
      office_phone: String(trip.contact || "").trim() || null,
      advertised_seats: seats,
    })
    .select("id, company_name, departure_city, destination_city, travel_date, departure_time, ticket_price, currency, office_phone, advertised_seats, status")
    .single();
  if (error) throw error;
  return data;
}

export async function listBusTripsForReview() {
  const client = requireSupabase();
  const { data, error } = await client
    .from("engaz_bus_trips")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function reviewBusTrip(tripId, decision) {
  if (!["approved", "rejected"].includes(decision)) throw new Error("قرار مراجعة الرحلة غير صالح.");
  const client = requireSupabase();
  const { data, error } = await client.rpc("engaz_review_bus_trip", {
    p_trip_id: tripId,
    p_decision: decision,
  });
  if (error) throw error;
  return data;
}

export async function createBusBookingRequest(booking) {
  const client = requireSupabase();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("سجّل الدخول أولاً لإرسال طلب الحجز.");
  const passengers = Number(booking.passengers || 1);
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > 8) {
    throw new Error("عدد المسافرين يجب أن يكون من 1 إلى 8.");
  }
  const customerName = String(booking.customerName || "").trim();
  const phone = String(booking.phone || "").trim();
  if (!booking.tripId || customerName.length < 2 || phone.length < 6) {
    throw new Error("أكمل الرحلة والاسم ورقم التواصل.");
  }

  const { data, error } = await client
    .from("engaz_bus_booking_requests")
    .insert({
      trip_id: booking.tripId,
      customer_name: customerName,
      contact_phone: phone,
      passengers,
      customer_note: String(booking.note || "").trim() || null,
    })
    .select("id, trip_id, customer_name, contact_phone, passengers, customer_note, status, created_at")
    .single();
  if (error) throw error;
  return data;
}

export async function listMyBusBookingRequests() {
  const client = requireSupabase();
  const { data, error } = await client
    .from("engaz_bus_booking_requests")
    .select("id, trip_id, customer_name, contact_phone, passengers, customer_note, status, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function listPendingBusBookingRequests() {
  const client = requireSupabase();
  const { data, error } = await client
    .from("engaz_bus_booking_requests")
    .select("*")
    .in("status", ["pending", "contacted"])
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function reviewBusBookingRequest(bookingId, decision) {
  if (!["contacted", "confirmed", "rejected"].includes(decision)) {
    throw new Error("قرار مراجعة الحجز غير صالح.");
  }
  const client = requireSupabase();
  const { data, error } = await client.rpc("engaz_review_bus_booking", {
    p_booking_id: bookingId,
    p_decision: decision,
  });
  if (error) throw error;
  return data;
}

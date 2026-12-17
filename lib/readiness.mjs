export async function readiness(checkDatabase) {
  try {
    await checkDatabase();
    return {
      status: 200,
      body: { status: "ok", checks: { database: "ok" } },
      error: null,
    };
  } catch (error) {
    return {
      status: 503,
      body: { status: "unavailable", checks: { database: "unavailable" } },
      error,
    };
  }
}

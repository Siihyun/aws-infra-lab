import { headers } from "next/headers";

export default async function UserPage() {
  const headerList = await headers();
  const userId = headerList.get("x-user-id");

  if (!userId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-black">
        <div className="text-center">
          <h1 className="text-6xl font-bold text-red-500">401</h1>
          <p className="mt-4 text-lg text-zinc-600 dark:text-zinc-400">
            Unauthorized - x-user-id header is required
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-black">
      <div className="rounded-lg border border-zinc-200 p-8 dark:border-zinc-800">
        <h1 className="text-2xl font-bold text-black dark:text-white">
          User Profile
        </h1>
        <div className="mt-6 space-y-3 text-zinc-600 dark:text-zinc-400">
          <p>
            <span className="font-medium text-black dark:text-white">ID:</span>{" "}
            {userId}
          </p>
          <p>
            <span className="font-medium text-black dark:text-white">
              Name:
            </span>{" "}
            Test User
          </p>
          <p>
            <span className="font-medium text-black dark:text-white">
              Role:
            </span>{" "}
            member
          </p>
        </div>
      </div>
    </div>
  );
}

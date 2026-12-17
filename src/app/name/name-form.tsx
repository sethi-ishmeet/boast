"use client";

import { useActionState, useState } from "react";
import { saveName } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function NameForm({ defaultName }: { defaultName: string }) {
  const [state, action, pending] = useActionState(saveName, {});
  const [name, setName] = useState(defaultName);

  return (
    <form action={action} className="mt-6 space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          autoFocus
          maxLength={60}
          aria-invalid={state.error ? true : undefined}
          className="h-10"
        />
        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      </div>
      <Button type="submit" disabled={pending || !name.trim()} className="h-10 w-full text-[15px]">
        Save name
      </Button>
    </form>
  );
}

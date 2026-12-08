-- Phase 3: accounts, profiles and the wardrobe.
-- Run once in the Supabase dashboard (SQL Editor > New query > paste > Run),
-- or with the Supabase CLI: `supabase db push`.

-- ---------------------------------------------------------------------------
-- Profiles: the public side of an account (username, name, bio).
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Null until the person picks one (Google sign-ups pick it after signing in).
  username text unique
    check (username ~ '^[a-z0-9_.]{3,20}$'),
  display_name text check (char_length(display_name) <= 50),
  bio text check (char_length(bio) <= 160),
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'Public profile for each account. Private details live in profile_private.';

-- Private details only the owner can see. Kept apart so a profile can be shown
-- to others without ever exposing these columns.
create table public.profile_private (
  id uuid primary key references public.profiles (id) on delete cascade,
  -- Needed for the 13+ rule and, later, stricter defaults for under-18s.
  birth_date date
);

-- Under-13s can't have an account. A CHECK constraint can't use the current
-- date, so a trigger enforces it whenever a birth date is set.
create function public.enforce_minimum_age()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.birth_date is not null and new.birth_date > (current_date - interval '13 years') then
    raise exception 'You must be 13 or older to use the app.' using errcode = 'check_violation';
  end if;
  if new.birth_date is not null and new.birth_date < date '1900-01-01' then
    raise exception 'Please enter a real date of birth.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger profile_private_minimum_age
  before insert or update of birth_date on public.profile_private
  for each row execute function public.enforce_minimum_age();

-- When someone signs up, create their profile rows. Email sign-ups send their
-- username and birth date as metadata; Google sign-ups fill them in afterwards.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    nullif(lower(new.raw_user_meta_data ->> 'username'), ''),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', '')
    )
  );
  insert into public.profile_private (id, birth_date)
  values (new.id, (nullif(new.raw_user_meta_data ->> 'birth_date', ''))::date);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row level security: Postgres checks these rules on every query, so a
-- signed-in user can only change their own rows, whatever the app sends.
alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;

create policy "Profiles are visible to everyone"
  on public.profiles for select
  using (true);

create policy "People can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "People can see their own private details"
  on public.profile_private for select
  to authenticated
  using ((select auth.uid()) = id);

-- A birth date can be set once (Google sign-ups set it after signing in) but not
-- changed afterwards, so nobody can make themselves older later.
create policy "People can set their birth date once"
  on public.profile_private for update
  to authenticated
  using ((select auth.uid()) = id and birth_date is null)
  with check ((select auth.uid()) = id);

-- Is a username free? Callable before signing up, and only ever answers yes or no.
create function public.username_available(name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (select 1 from public.profiles where username = lower(name));
$$;

grant execute on function public.username_available(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Wardrobe: clothes the person owns or wants.
-- ---------------------------------------------------------------------------
create table public.wardrobe_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  list text not null default 'owned' check (list in ('owned', 'wishlist')),
  name text not null check (char_length(name) between 1 and 100),
  category text not null check (category in ('top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory')),
  brand text check (char_length(brand) <= 60),
  -- Price in pence (or cents), so sums are exact.
  price_minor integer check (price_minor >= 0),
  currency text not null default 'GBP' check (currency ~ '^[A-Z]{3}$'),
  product_url text check (product_url ~ '^https?://' and char_length(product_url) <= 2000),
  -- Path of the cut-out image in the "wardrobe" storage bucket: <owner id>/<item id>.webp (or .png).
  image_path text not null,
  image_width integer not null check (image_width > 0),
  image_height integer not null check (image_height > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index wardrobe_items_owner_list on public.wardrobe_items (owner_id, list, created_at desc);

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger wardrobe_items_touch
  before update on public.wardrobe_items
  for each row execute function public.touch_updated_at();

alter table public.wardrobe_items enable row level security;

-- The wardrobe is private for now. Public outfits (phase 6) will show their
-- items through the outfit, not by opening up this table.
create policy "People can see their own wardrobe"
  on public.wardrobe_items for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy "People can add to their own wardrobe"
  on public.wardrobe_items for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "People can edit their own wardrobe"
  on public.wardrobe_items for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "People can remove from their own wardrobe"
  on public.wardrobe_items for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- ---------------------------------------------------------------------------
-- Image storage: a private bucket with one folder per person.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wardrobe', 'wardrobe', false, 2097152, array['image/webp', 'image/png']);

create policy "People can see their own wardrobe images"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "People can upload their own wardrobe images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "People can replace their own wardrobe images"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "People can delete their own wardrobe images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);

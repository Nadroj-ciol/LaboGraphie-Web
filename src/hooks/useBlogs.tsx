import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export type ReactionType = "like" | "love" | "fire" | "insightful";

export interface BlogReactionsMap {
  like?: number;
  love?: number;
  fire?: number;
  insightful?: number;
}

export function getTotalReactions(reactions?: BlogReactionsMap | null): number {
  if (!reactions) return 0;
  return (
    (reactions.like || 0) +
    (reactions.love || 0) +
    (reactions.fire || 0) +
    (reactions.insightful || 0)
  );
}

export interface Blog {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string | null;
  image_url: string | null;
  category: string;
  read_time: string | null;
  is_featured: boolean | null;
  published: boolean | null;
  views_count?: number;
  reactions?: BlogReactionsMap | null;
  created_at: string;
  updated_at: string;
}

export type BlogInsert = Omit<Blog, "id" | "created_at" | "updated_at" | "views_count" | "reactions">;
export type BlogUpdate = Partial<BlogInsert>;

// Fetch all published blogs (public)
export const usePublishedBlogs = () => {
  return useQuery({
    queryKey: ["blogs", "published"],
    staleTime: 30 * 1000,
    refetchOnMount: true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blogs")
        .select("*")
        .eq("published", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Blog[];
    },
  });
};

// Fetch single blog by slug (public)
export const useBlog = (slug: string) => {
  return useQuery({
    queryKey: ["blogs", slug],
    staleTime: 30 * 1000,
    refetchOnMount: true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blogs")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();

      if (error) throw error;
      return data as Blog | null;
    },
    enabled: !!slug,
  });
};

// Fetch all blogs (admin / team)
export const useAllBlogs = () => {
  return useQuery({
    queryKey: ["blogs", "all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blogs")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Blog[];
    },
  });
};

// Create blog (admin / team)
export const useCreateBlog = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (blog: BlogInsert) => {
      const { data, error } = await supabase
        .from("blogs")
        .insert(blog)
        .select()
        .single();

      if (error) throw error;
      return data as Blog;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["blogs"] });
    },
  });
};

// Update blog (admin / team)
export const useUpdateBlog = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: BlogUpdate }) => {
      const { data, error } = await supabase
        .from("blogs")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as Blog;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["blogs"] });
    },
  });
};

// Delete blog (admin / team)
export const useDeleteBlog = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("blogs").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["blogs"] });
    },
  });
};

// Increment blog view count (public RPC)
export const useIncrementBlogView = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (blogId: string) => {
      const { data, error } = await supabase.rpc("increment_blog_view" as never, {
        _blog_id: blogId,
      } as never);
      if (error) throw error;
      return typeof data === "number" ? data : 0;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["blogs"] });
    },
  });
};

// Toggle a blog reaction (public RPC)
export const useToggleBlogReaction = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      blogId,
      reaction,
      delta,
    }: {
      blogId: string;
      reaction: ReactionType;
      delta: 1 | -1;
    }) => {
      const { data, error } = await supabase.rpc("toggle_blog_reaction" as never, {
        _blog_id: blogId,
        _reaction: reaction,
        _delta: delta,
      } as never);
      if (error) throw error;
      return (data || {}) as unknown as BlogReactionsMap;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["blogs"] });
    },
  });
};

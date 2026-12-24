import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, errorMessage, VersionMismatchError } from '../lib/api';

const LISTS = ['snippets', 'list'];
const one = (id) => ['snippets', 'one', id];

export function useSnippetList(filters) {
  return useQuery({
    queryKey: [...LISTS, filters],
    queryFn: async ({ signal }) => {
      const { data } = await api.get('/snippets', { params: filters, signal });
      // The site and the server deploy separately, so for a few minutes one can
      // be newer than the other. Show a message instead of crashing.
      if (!Array.isArray(data?.items)) throw new VersionMismatchError();
      return data;
    },
    // Keep showing the old page while the next one loads, instead of flashing.
    placeholderData: keepPreviousData,
  });
}

export function useSnippet(id) {
  return useQuery({
    queryKey: one(id),
    queryFn: async ({ signal }) => (await api.get(`/snippets/${id}`, { signal })).data,
    enabled: Boolean(id),
  });
}

export function useSaveSnippet(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values) =>
      (await (id ? api.patch(`/snippets/${id}`, values) : api.post('/snippets', values))).data,
    onSuccess: (saved) => {
      queryClient.setQueryData(one(saved._id), saved);
      return queryClient.invalidateQueries({ queryKey: LISTS });
    },
  });
}

export function useDeleteSnippet(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete(`/snippets/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LISTS }),
  });
}

export function useShareSnippet(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (share) =>
      share ? (await api.post(`/snippets/${id}/share`)).data.shareId
            : api.delete(`/snippets/${id}/share`).then(() => null),
    onSuccess: (shareId) => {
      queryClient.setQueryData(one(id), (old) => old && { ...old, shareId });
      queryClient.invalidateQueries({ queryKey: LISTS });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

// An optimistic update: the star changes the moment it is clicked, before the
// server replies. If the server says no, the old lists are put back.
export function useToggleFavorite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isFavorite }) => api.patch(`/snippets/${id}`, { isFavorite }),
    onMutate: async ({ id, isFavorite }) => {
      // A list request already on its way could overwrite our change.
      await queryClient.cancelQueries({ queryKey: LISTS });
      const previous = queryClient.getQueriesData({ queryKey: LISTS });
      queryClient.setQueriesData({ queryKey: LISTS }, (list) => list && {
        ...list,
        items: list.items.map((s) => (s._id === id ? { ...s, isFavorite } : s)),
      });
      return { previous };
    },
    onError: (error, variables, context) => {
      context?.previous.forEach(([key, list]) => queryClient.setQueryData(key, list));
      toast.error(errorMessage(error));
    },
    // Whatever happened, finish with what the server really has.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['snippets'] }),
  });
}


-- Create a flexible user_app_data table for all app data (mirrors localStorage)
CREATE TABLE public.user_app_data (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  data_key TEXT NOT NULL,
  data_value JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, data_key)
);

-- Enable RLS
ALTER TABLE public.user_app_data ENABLE ROW LEVEL SECURITY;

-- Users can only access their own data
CREATE POLICY "Users can view their own data"
  ON public.user_app_data FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own data"
  ON public.user_app_data FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own data"
  ON public.user_app_data FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own data"
  ON public.user_app_data FOR DELETE
  USING (auth.uid() = user_id);

-- Create index for fast lookups
CREATE INDEX idx_user_app_data_user_key ON public.user_app_data(user_id, data_key);

-- Auto-update timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_user_app_data_updated_at
  BEFORE UPDATE ON public.user_app_data
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for cross-device sync
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_app_data;

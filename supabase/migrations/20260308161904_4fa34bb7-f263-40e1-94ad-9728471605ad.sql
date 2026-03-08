CREATE POLICY "Trainers can view all messages"
ON public.chat_message
FOR SELECT
TO public
USING (is_trainer(auth.uid()));
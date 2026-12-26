BEGIN;
CREATE OR REPLACE FUNCTION public.pds_set_completion(p_task_id uuid,p_complete boolean,p_started_at timestamptz,p_ended_at timestamptz,p_key uuid,p_blocked_reason text)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE t public.pds_tasks%ROWTYPE;
BEGIN
 SELECT * INTO t FROM public.pds_tasks WHERE id=p_task_id AND deleted_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'task missing'; END IF;
 IF p_complete THEN
  IF t.status='completed' THEN RETURN to_jsonb(t); END IF;
  IF p_key IS NULL OR p_started_at IS NULL OR p_ended_at IS NULL OR p_ended_at<p_started_at THEN RAISE EXCEPTION 'invalid execution'; END IF;
  IF EXISTS(SELECT 1 FROM public.pds_execution_logs WHERE idempotency_key=p_key) THEN RETURN to_jsonb(t); END IF;
  INSERT INTO public.pds_execution_logs(task_id,started_at,ended_at,blocked_reason,record_type,completion_cycle,idempotency_key)
  VALUES(t.id,p_started_at,p_ended_at,coalesce(p_blocked_reason,''),'completion',t.completion_cycle,p_key);
  UPDATE public.pds_tasks SET status='completed',completed_at=now(),updated_at=now() WHERE id=t.id RETURNING * INTO t;
 ELSE
  IF t.status='pending' THEN RETURN to_jsonb(t); END IF;
  UPDATE public.pds_tasks SET status='pending',completed_at=NULL,completion_cycle=completion_cycle+1,updated_at=now() WHERE id=t.id RETURNING * INTO t;
 END IF;
 RETURN to_jsonb(t);
END; $$;
REVOKE ALL ON FUNCTION public.pds_set_completion(uuid,boolean,timestamptz,timestamptz,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pds_set_completion(uuid,boolean,timestamptz,timestamptz,uuid,text) TO service_role;
COMMIT;
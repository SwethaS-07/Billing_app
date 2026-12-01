import { useEffect } from "react";
import { App, Button, Card, Form, Spin } from "antd";
import { SaveOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/api/client";
import type { Faq } from "@/api/types";
import { FaqListEditor } from "@/components/ListEditors";
import { PageBar } from "@/components/PageBar";

/** Site-wide questions: the Q&A page shows all visible ones; the home page shows those marked "Show on home". */
export default function FaqsPage() {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm<{ items: Faq[] }>();
  const { data, isLoading } = useQuery({ queryKey: ["faqs"], queryFn: async () => (await api.get<Faq[]>("/faqs")).data });

  useEffect(() => {
    if (data) form.setFieldsValue({ items: data });
  }, [data, form]);

  const save = useMutation({
    mutationFn: (items: Faq[]) => api.put("/faqs", { items: items.map(({ id, question, answer, showOnHome, active }) => ({ id, question, answer, showOnHome: !!showOnHome, active: active ?? true })) }),
    onSuccess: () => (message.success("Questions saved"), void qc.invalidateQueries({ queryKey: ["faqs"] })),
    onError: (e) => message.error(errorMessage(e)),
  });

  if (isLoading) return <Spin />;
  return (
    <Form form={form} layout="vertical" onFinish={() => save.mutate((form.getFieldsValue(true) as { items?: Faq[] }).items ?? [])}>
      <PageBar
        sticky
        title="Questions & Answers"
        subtitle="Shown on the Q&A page and in Google's FAQ results. Tick “Show on home” for the home page block."
        actions={
          <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={save.isPending}>
            Save
          </Button>
        }
      />
      <Card>
        <FaqListEditor name="items" showOnHome />
      </Card>
    </Form>
  );
}

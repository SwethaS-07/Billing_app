import { Button, Card, Checkbox, Empty, Form, Input, Space, Switch } from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import type { NamePath } from "antd/es/form/interface";
import { SortableArea, SortableItem } from "./Sortable";

const linkRule = {
  pattern: /^(\/|https?:\/\/|mailto:|tel:|#)/,
  message: "Use a path like /collections or a full https:// link",
};

/** Ordered label + link rows (menus, footer columns). */
export function LinkListEditor({ name, addLabel = "Add link", max = 20 }: { name: NamePath; addLabel?: string; max?: number }) {
  return (
    <Form.List name={name}>
      {(fields, { add, remove, move }) => (
        <div style={{ display: "grid", gap: 8 }}>
          <SortableArea ids={fields.map((f) => f.key)} onMove={move}>
            {fields.map((field) => (
              <SortableItem key={field.key} id={field.key}>
                {(handle) => (
                  <Space.Compact style={{ width: "100%" }} block>
                    <span style={{ display: "flex", alignItems: "center", padding: "0 4px", border: "1px solid #d9d9d9", borderRight: 0, borderRadius: "6px 0 0 6px" }}>{handle}</span>
                    <Form.Item name={[field.name, "label"]} noStyle rules={[{ required: true, message: "Label" }]}>
                      <Input placeholder="Label" style={{ width: "40%" }} />
                    </Form.Item>
                    <Form.Item name={[field.name, "href"]} noStyle rules={[{ required: true, message: "Link" }, linkRule]}>
                      <Input placeholder="/collections/sacred-shankha" />
                    </Form.Item>
                    <Button icon={<DeleteOutlined />} onClick={() => remove(field.name)} aria-label="Remove link" />
                  </Space.Compact>
                )}
              </SortableItem>
            ))}
          </SortableArea>
          {fields.length < max && (
            <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({ label: "", href: "" })}>
              {addLabel}
            </Button>
          )}
        </div>
      )}
    </Form.List>
  );
}

/** Ordered question / answer list. Answers support **bold** and [label](/path) links. */
export function FaqListEditor({ name, showOnHome = false }: { name: NamePath; showOnHome?: boolean }) {
  return (
    <Form.List name={name}>
      {(fields, { add, remove, move }) => (
        <div style={{ display: "grid", gap: 12 }}>
          {fields.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No questions yet" />}
          <SortableArea ids={fields.map((f) => f.key)} onMove={move}>
            {fields.map((field, i) => (
              <SortableItem key={field.key} id={field.key}>
                {(handle) => (
                  <Card
                    size="small"
                    style={{ marginBottom: 12 }}
                    title={
                      <Space>
                        {handle}
                        <span>Question {i + 1}</span>
                      </Space>
                    }
                    extra={
                      <Space>
                        {showOnHome && (
                          <Form.Item name={[field.name, "showOnHome"]} valuePropName="checked" noStyle>
                            <Checkbox>Show on home</Checkbox>
                          </Form.Item>
                        )}
                        <Form.Item name={[field.name, "active"]} valuePropName="checked" noStyle>
                          <Switch size="small" checkedChildren="Visible" unCheckedChildren="Hidden" />
                        </Form.Item>
                        <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => remove(field.name)} aria-label="Remove question" />
                      </Space>
                    }
                  >
                    <Form.Item name={[field.name, "question"]} rules={[{ required: true, message: "Enter the question" }]} style={{ marginBottom: 8 }}>
                      <Input placeholder="Question" />
                    </Form.Item>
                    <Form.Item name={[field.name, "answer"]} rules={[{ required: true, message: "Enter the answer" }]} style={{ marginBottom: 0 }} extra="Tip: link with [text](/collections/cowrie), bold with **text**">
                      <Input.TextArea placeholder="Answer" autoSize={{ minRows: 2, maxRows: 10 }} />
                    </Form.Item>
                  </Card>
                )}
              </SortableItem>
            ))}
          </SortableArea>
          <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({ question: "", answer: "", active: true, showOnHome: false })}>
            Add question
          </Button>
        </div>
      )}
    </Form.List>
  );
}

export { linkRule };

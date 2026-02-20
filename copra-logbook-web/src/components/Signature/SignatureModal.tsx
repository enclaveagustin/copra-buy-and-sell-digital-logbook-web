import { useRef, useState } from 'react';
import { Modal, Button, Space, message, Upload, Tabs } from 'antd';
import { UploadOutlined, EditOutlined, ClearOutlined } from '@ant-design/icons';
import SignatureCanvas from 'react-signature-canvas';
import { transactionsApi } from '../../services/endpoints';

interface Props {
  transactionId: string;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export default function SignatureModal({ transactionId, open, onClose, onSaved }: Props) {
  const sigRef = useRef<SignatureCanvas>(null);
  const [saving, setSaving] = useState(false);

  const handleDrawSave = async () => {
    if (!sigRef.current || sigRef.current.isEmpty()) {
      message.warning('Please draw a signature first');
      return;
    }
    setSaving(true);
    try {
      const base64 = sigRef.current.toDataURL('image/png');
      // Remove the data:image/png;base64, prefix
      const base64Data = base64.split(',')[1];
      await transactionsApi.uploadSignatureBase64(transactionId, base64Data);
      message.success('Signature saved');
      onSaved();
    } catch {
      message.error('Failed to save signature');
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (file: File) => {
    setSaving(true);
    try {
      await transactionsApi.uploadSignature(transactionId, file);
      message.success('Signature uploaded');
      onSaved();
    } catch {
      message.error('Failed to upload signature');
    } finally {
      setSaving(false);
    }
    return false; // Prevent default upload
  };

  const tabItems = [
    {
      key: 'draw',
      label: (
        <span>
          <EditOutlined /> Draw
        </span>
      ),
      children: (
        <div>
          <div
            style={{
              border: '1px solid #d9d9d9',
              borderRadius: 8,
              marginBottom: 12,
              background: '#fff',
            }}
          >
            <SignatureCanvas
              ref={sigRef}
              penColor="black"
              canvasProps={{
                width: 450,
                height: 200,
                className: 'signature-canvas',
                style: { borderRadius: 8 },
              }}
            />
          </div>
          <Space>
            <Button
              icon={<ClearOutlined />}
              onClick={() => sigRef.current?.clear()}
            >
              Clear
            </Button>
            <Button type="primary" onClick={handleDrawSave} loading={saving}>
              Save Signature
            </Button>
          </Space>
        </div>
      ),
    },
    {
      key: 'upload',
      label: (
        <span>
          <UploadOutlined /> Upload
        </span>
      ),
      children: (
        <Upload
          accept="image/*"
          maxCount={1}
          beforeUpload={(file) => {
            handleUpload(file);
            return false;
          }}
          showUploadList={false}
        >
          <Button icon={<UploadOutlined />} loading={saving}>
            Upload Signature Image
          </Button>
        </Upload>
      ),
    },
  ];

  return (
    <Modal
      title="Seller Signature"
      open={open}
      onCancel={onClose}
      footer={null}
      width={520}
      destroyOnClose
    >
      <Tabs items={tabItems} />
    </Modal>
  );
}
